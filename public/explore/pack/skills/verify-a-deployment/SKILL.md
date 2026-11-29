---
name: verify-a-deployment
description: Verify deployed work on the live address. Use after every deploy, before you say it runs.
---
# Verify a deployment

Tests passing on your machine do not mean it runs on the server. Verify the live address.

## Steps

1. The address responds (HTTP 200) and runs the version you deployed (version number or commit).
2. Open the page in a real browser at phone width (390 px) and desktop width (1440 px) and take a screenshot of both.
3. Walk the main user path to the end. Check the result in the data, not just by a "Sent" message.
4. Check the browser console: no errors caused by your code.
5. Check the headers: security, and whether the page should be indexed.
6. Make sure nothing secret leaked out: keys, internal addresses, file paths.
7. Write down what passed, where and when. Anything you did not verify, write down as unverified.

## Output

Address, version, phone and desktop screenshots, check results and a list of what is left.
