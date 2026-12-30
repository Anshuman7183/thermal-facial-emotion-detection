"""Step 7. Trains one way of answering, and scores it on the validation videos.

    uv run python 7_compare.py guess | frozen | small | other     [--seed 0] [--rounds 10]
    uv run python 7_compare.py table                              (writes RUNS.md)

MLflow keeps the settings and scores of every run on this computer, with no pictures.
See them with: uv run mlflow ui --backend-store-uri sqlite:///<data folder>/runs/mlflow.db
"""

import argparse
import os
import time
from pathlib import Path

import numpy as np

from lib.dataset import training, validation
from lib.scoring import auc, down_scores, matching_threshold, range_over_videos
from lib.settings import RUNS

os.environ["MLFLOW_DISABLE_TELEMETRY"] = "true"  # Nothing is sent to MLflow's makers.
os.environ["MLFLOW_DISABLE_AGENT_HINT"] = "1"


def guess(data, squares, options):
    """Always the most common answer of the training heads that were marked by hand."""
    _, is_down, _, group, _ = data
    return np.full(len(squares), float(is_down[group == "by hand"].mean() > 0.5)), None


def frozen(data, squares, options):
    """A simple classifier on what the network sees before any fine-tuning."""
    import torch
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import make_pipeline
    from sklearn.preprocessing import StandardScaler

    from lib.model import LookingDown, to_input

    pictures, is_down, weight, group, _ = data
    # All heads marked by hand, and some of the others.
    random = np.random.default_rng(options.seed)
    rows = np.flatnonzero(group == "by hand")
    others = np.flatnonzero((weight > 0) & (group != "by hand"))
    rows = np.sort(np.append(rows, random.choice(others, min(3000, len(others)), replace=False)))
    model = LookingDown().eval()
    model.network.reset_classifier(0)

    @torch.inference_mode()
    def seen(heads):
        parts = [heads[i : i + 256] for i in range(0, len(heads), 256)]
        x = [model.network((to_input(p) - model.mean) / model.spread).numpy() for p in parts]
        return np.concatenate(x)

    simple = make_pipeline(StandardScaler(), LogisticRegression(alpha=100, max_iter=2000))
    share = weight[rows] / weight[rows].mean()
    simple.fit(seen(pictures[rows]), is_down[rows], logisticregression__sample_weight=share)
    return simple.predict_proba(seen(squares))[:, 1], None


def fine_tuned(data, squares, options):
    from lib.model import OTHER, SMALL, answer, train

    pictures, is_down, weight, _, _ = data
    name = OTHER if options.way == "other" else SMALL
    model = train(pictures, is_down, weight, seed=options.seed, name=name, rounds=options.rounds)
    return answer(model, squares), model


def write_table(mlflow):
    """All runs in one table, for the repo. It holds settings and scores, and no pictures."""
    names = {
        "guess": "Always the most common answer",
        "frozen": "Simple classifier on frozen MobileNetV3-small features",
        "small": "Fine-tuned MobileNetV3-small",
        "other": "Fine-tuned MobileNetV4-conv-small",
    }
    runs = mlflow.search_runs(experiment_names=["looking-down"], order_by=["start_time"])
    # The first runs did not write this setting down. It was 1.
    runs["params.hand"] = runs["params.hand"].fillna("1")
    lines = [
        "# Runs on the validation videos",
        "",
        "Written by `7_compare.py table` from MLflow. The marks were made by Claude, an AI. These "
        "scores were used to choose the model, so they are not the test. The test is in "
        "[docs/RESULTS.md](../../docs/RESULTS.md).",
        "",
        "| Date | Model | Seed | Hand marks | Rounds | AUC | Right | 95% range | Found | Correct "
        "| Seconds |",
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for _, run in runs.iterrows():
        m = {key: run[f"metrics.{key}"] for key in ("auc", "right", "right_low", "right_high")}
        found, correct = run["metrics.found"], run["metrics.correct"]
        cells = [
            f"{run['start_time'].to_pydatetime().astimezone():%d %b %Y %H:%M}",
            names[run["params.way"]],
            run["params.seed"],
            f"x{float(run['params.hand']):g}",
            run["params.rounds"] if run["params.way"] in ("small", "other") else "-",
            f"{m['auc']:.3f}",
            f"{100 * m['right']:.1f}%",
            f"{100 * m['right_low']:.0f} to {100 * m['right_high']:.0f}%",
            f"{100 * found:.0f}%",
            "-" if np.isnan(correct) else f"{100 * correct:.0f}%",
            f"{run['metrics.seconds']:.0f}",
        ]
        lines.append("| " + " | ".join(cells) + " |")
    Path(__file__).with_name("RUNS.md").write_text(
        "\n".join(lines) + "\n", encoding="utf-8", newline="\n"
    )


WAYS = {"guess": guess, "frozen": frozen, "small": fine_tuned, "other": fine_tuned}


def main():
    ask = argparse.ArgumentParser()
    ask.add_argument("way", choices=[*WAYS, "table"])
    ask.add_argument("--seed", type=int, default=0)
    ask.add_argument("--rounds", type=int, default=10)
    ask.add_argument("--hand", type=float, default=1, help="draw hand-marked heads this much more")
    ask.add_argument("--threads", type=int, default=6)
    options = ask.parse_args()

    import mlflow
    import torch

    RUNS.mkdir(parents=True, exist_ok=True)
    mlflow.set_tracking_uri(f"sqlite:///{(RUNS / 'mlflow.db').as_posix()}")
    if options.way == "table":
        return write_table(mlflow)

    torch.set_num_threads(options.threads)
    data = training("checked.npy")
    data[2][data[3] == "by hand"] *= options.hand
    name = f"{options.way}-{options.seed}" + (f"-hand{options.hand:g}" if options.hand != 1 else "")
    squares, is_down, videos = validation()
    start = time.time()
    score, model = WAYS[options.way](data, squares, options)
    seconds = time.time() - start

    threshold = matching_threshold(score, is_down) if options.way != "guess" else 0.5
    said_down = score >= threshold
    result = down_scores(said_down, is_down)
    low, high = range_over_videos(lambda i: (said_down[i] == is_down[i]).mean(), videos)
    numbers = {
        "auc": auc(score, is_down),
        "threshold": threshold,
        "right": result["right"],
        "right_low": low,
        "right_high": high,
        "always_guess": result["always_guess"],
        "found": result["found"],
        "correct": result["correct"],
        "seconds": seconds,
    }

    mlflow.set_experiment("looking-down")
    groups, counts = np.unique(data[3], return_counts=True)
    with mlflow.start_run(run_name=name):
        mlflow.log_params(vars(options))
        mlflow.log_params({f"heads {g}": int(n) for g, n in zip(groups, counts, strict=True)})
        mlflow.log_metrics({name: float(value) for name, value in numbers.items()})
    if model is not None:
        torch.save(model.state_dict(), RUNS / f"{name}.pt")
    print(name, {k: round(float(v), 3) for k, v in numbers.items()})


if __name__ == "__main__":
    main()
