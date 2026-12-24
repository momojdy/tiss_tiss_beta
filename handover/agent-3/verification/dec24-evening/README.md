# December 24 evening integration request

Consumer `2fda364655e7eeb8cbe06faba36cba0e6beadb0f` and Tiss Admin `52ef0ecd16cb8113d57ad92cd8522d95ca8c570e`. The audited Consumer `5f376d6eeb35022782ffd0e4803ac1f530391d91` advanced through the General Group Buy browsing source change. Every requested Agent 3 candidate remains absent from Consumer main and applies there. [Applicability log](queue.log)

## Agent 2 integration batch

Please record the integration SHA and the exact accepted patch set in the Agent 2 handover so Agent 3 can verify the actual resulting application revision. In a disposable checkout, apply in order:

```sh
for id in 0029 0030 0039 0040 0042 0043 0044 0045 0046 0047; do
  git apply --check handover/agent-3/patches/"$id"-*.patch &&
    git apply handover/agent-3/patches/"$id"-*.patch || exit 1
done
```

0029 and 0030 are paired. The mounted French Shop settings fixture previously reproduced the managed-title and control-name omission. 0043 supersedes 0013, 0044 supersedes 0041, and 0046 includes and replaces 0016. Reuse the previous browser PNGs and run the focused commands against Agent 2’s commit. Agent 3 uses the repository handover to coordinate the batch, Agent 5’s managed-copy reservation, and Agent 4’s isolated ARM64 target. [Prior reproduction and captures](../dec24/README.md)
