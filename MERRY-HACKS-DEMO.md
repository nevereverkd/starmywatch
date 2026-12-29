# Night Shift at Merry Hacks

Track 03 · Developer Tools & Infrastructure

Run `./demo-inventory.sh` from this folder. The runner uses the bundled ChatGPT Node on this Mac. Set `NIGHT_SHIFT_NODE` to select a different Node 24+ binary. For a fresh copy, install dependencies with `npm ci` before the demo.

## 90-second walkthrough

1. **Problem.** A nested inventory lookup scans thousands of requested SKUs for every item. An optimization has to preserve item order and repeat matches for duplicate SKU requests.
2. **Run the demo.** Night Shift's scanner locates the nested loop. The runner compares the committed Tirion patch with the pricing file from the parent commit. Both snapshots include the existing subtotal correction.
3. **Show the evidence.** TypeScript checks and the existing pricing test run on both snapshots. Matching checks cover duplicate requests, order and empty inputs. The runner compares both outputs on the benchmark input, then takes the median of seven samples per version.
4. **Open the printed receipt.** Point to the finding, the measured local timing and the 10% acceptance threshold. Read the timing from the current run because it varies by machine.

## Local quality gate

Tirion generated the committed optimization. The demo passes when both snapshots typecheck and pass the inventory tests, matching behavior agrees, and the median lookup time improves by at least 10%. The workflow runs without external credentials or services after installing dependencies. The terminal and JSON receipt show the local gate result.

Night Shift began as a team project. Confirm the Merry Hacks reuse rules with the organizers and credit Somya, Sachin and Kush in the submission.

## Hosted judge walkthrough

1. Open Studio in Live mode and select **Run Tirion patch**. Explain that the browser executes the committed baseline and the committed Tirion candidate. Point to the behavior checks and fresh median timings.
2. Select **Try a broken patch**. Explain that it drops repeated SKU requests, so the gate rejects it before benchmarking and offers no PR action.
3. Run the good patch again and open the existing PR. Ask Starmy which checks passed in the recorded inventory run. The answer uses the published receipt, while the browser panel reports the current run.

For maintainer feedback, ask an inventory developer to try both buttons without coaching. Ask what evidence they would need before approving the PR, where they hesitated, and whether the rejection reason is clear. Record the date, their role, and their actual observations before citing feedback to judges.
