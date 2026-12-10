# Interaction inventory

## WP-02 · Static census checkpoint

| Role | JSX control templates | Navigation-like call sites | Gesture or lifecycle call sites |
| --- | ---: | ---: | ---: |
| Consumer | 2,980 | 660 | 61 |
| Business Space | 384 | 85 | 7 |
| Goodies courier | 10 | 0 | 2 |
| Tiss Admin | 1,233 | 252 | 21 |
| Total | 4,607 | 997 | 91 |

The [machine-readable register](INTERACTION_INVENTORY.json) records component names, in-source label props, known callbacks and literal navigation arguments. A call site in mapped content counts as one template. The audit still needs to resolve custom and spread-prop handlers, computed destinations, fallback branches, role and state conditions, and representative repeated items.

Template discovery establishes no passed interaction count. A runtime result must identify the mounted screen, triggered control or gesture, expected route or command, actual effect, and applicable error, cancellation, back, and recovery checks.

The Goodies Courier page maps its ten control templates and two lifecycle sites to the assignment, consent, maps and recovery paths. The live isolated browser walk and the targeted tests have separate evidence for each supported claim. [Courier interaction trace](screens/WTX-APP-MODE-K-4e8d2174ccf1.md)

Business Space has 22 `app.sheet` calls and five `app.panel` calls. The census checks their literal targets and the statically resolved page calls against their respective hosts. The source trace also records the eight page call sites that receive computed targets. [Workspace dispatch](screens/WTX-APP-MODE-V-3daefcbc0d32.md#workspace-route-entries)
