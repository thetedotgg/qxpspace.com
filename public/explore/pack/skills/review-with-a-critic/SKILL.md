---
name: review-with-a-critic
description: Independent review of a finished change by a second model (for example Claude writes and Fable reviews). Use before you say "done" on a non-trivial change.
---
# Review with a critic

The author does not review their own work. The critic starts in a clean context and gets only what it needs to judge.

## Steps

1. Make sure the change is finished and does not change during the review.
2. Give the critic the original brief, the diff, the test results and access to the surrounding code.
   Do not pass on the author's opinion of the quality or another critic's verdict.
3. For every finding, ask for its severity and location in the code (file:line), plus a scenario where it fails, or evidence.
4. The critic fixes nothing. The author makes the fixes.
5. After fixing, run the affected tests and give the critic only the fix diff to check.
6. Anything nobody ran is "unverified", not "passed".

## Output

A list of confirmed findings, most severe first, each with its status: fixed, or kept with a reason.
