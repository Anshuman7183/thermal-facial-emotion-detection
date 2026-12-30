# The "looking down" model

A small PyTorch model that sees one head from a class picture and says how likely it is that the head is tilted down, to a desk, a book, a phone or a lap. The scores are in [docs/RESULTS.md](../../docs/RESULTS.md), and what the model is for is in [docs/MODEL-CARD.md](../../docs/MODEL-CARD.md).

**The model did not pass its test, so the site does not use it.**

The website and the API don't need anything in this folder.

## The data stays outside the repo

The pictures show real school children. The dataset, the cut-out heads, the sheets and the marks are in one folder beside the repo (`thermal-facial-data/looking-down`). Set `LOOKING_DOWN_DATA` to use another folder. Never put anything from it in Git or online.

Download `SCB_BowTurnHead_20250509.zip` from the address in [docs/DATA.md](../../docs/DATA.md), and save it there as `download/scb.zip`. Step 1 checks its size and its SHA-256.

## The steps

You need [uv](https://docs.astral.sh/uv/). Run these in PowerShell, in this folder:

```powershell
uv sync --group train

uv run python 1_find_heads.py                  # Finds the heads with the site's own head model
uv run python 2_choose_test_heads.py           # Draws the test heads by chance
uv run python 3_marking_page.py                # The page where a person marks the test heads
uv run python 4_cut_heads.py                   # Cuts out heads for training and validation

uv run python 5_sheets.py validation           # Sheets for the marks made by Claude, an AI
uv run python 5_sheets.py chance
uv run python 6_other_videos.py first-model.npy
uv run python 5_sheets.py unsure               # The heads that a first model is unsure about
uv run python 6_other_videos.py checked.npy    # Checks the unmarked heads

uv run python 7_compare.py small --hand 2.5    # Also: guess, frozen, other
uv run python 8_export.py small-0-hand2.5      # Writes the ONNX files and compares them
uv run python 8_export.py small-0-hand2.5 fp16 # Keeps the chosen one in the folder "model"
uv run python 9_test.py                        # Once, on a frozen model
uv run python 10_mistakes.py                   # Shows the heads that it got wrong
uv run python 11_heads_found.py <folder>       # Heads found, missed and false, from the whole pictures
```

`lib` holds the parts that the steps share. `uv run pytest` tests them without the dataset and without PyTorch.

## Who made the marks

- **Test:** Anshuman, by hand, on the page of step 3. The page never shows what a model thinks.
- **Training and validation:** Claude, an AI, by looking at the sheets of step 5. The training also uses the dataset's own marks.
