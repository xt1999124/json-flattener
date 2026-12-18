# Fastest Nested JSON Flattener

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/xt1999124/json-flattener/rank.svg)
![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/xt1999124/json-flattener/reward.svg)

A fast nested-JSON flattener for the make.fun challenge: it turns deeply nested objects and arrays into a flat map of dotted keys (for example `a.b.0.c`) in a single iterative pass. The walk uses an explicit stack instead of recursion, builds each key by appending to a shared prefix buffer, and writes results straight into the output object, which keeps allocations low on wide and deep inputs alike.

Entry for the make.fun competition: https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce

## Run

`node main.ts` reads the challenge input and writes the flattened result.
