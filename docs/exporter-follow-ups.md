# Remaining exporter work (outside this repository)

These issues belong to the `aaa` log conversion pipeline. Viewer changes expose
available records and uncertainty; they do not correct the source data.

- **Auditor attribution:** `transcript.py` treats model events with `role=None`
  as auditor events when pairing context and timing. Scaffold target calls may
  have the same role. Use authoritative model/request identity and chronological
  attribution rather than zipping every unlabelled model event with auditor turns.
- **Complete model inputs:** export full request messages, tool definitions,
  stable model-event IDs, and output IDs for auditor, target, and judge calls.
  Four-hundred-character previews and references into a reconstructed history
  cannot establish exactly what a model received. The current viewer explicitly
  labels auditor context as exporter-provided references/previews.
- **Judge exchanges:** preserve all recorded request/response attempts and judge
  model identity. The current export discards raw responses and selected attempt
  fields. The viewer exposes the complete exported judge object but cannot supply
  discarded exchanges.
- **Tool results across queries:** reconstruct results across an entire target
  session, not only within one `query_target` group. Results arriving in the next
  query's initial input are otherwise lost. Preserve full quarantined results,
  not just previews, and keep missing results distinct from recorded empty strings.
- **Stable citation locations:** export target turn/model-event identifiers and
  channel provenance directly with each target turn. Currently a quote can only
  be located within its wrapper event by matching available text. Input-context
  citations are not attached to output turns, and unlocated citations are labeled.
- **Manual backfill:** `dump_log.py` still uses the single-sample writer. It must
  use the same sample IDs and multi-sample writer as the task-end hook, with
  deliberate handling of old duplicate dumps.
- **Usage:** calculate usage by sample and actual model role. The current
  whole-evaluation residual calculation can create negative judge counts or
  attribute another model's usage to the judge. Invalid counts are displayed as
  unavailable; valid-looking but incorrectly attributed counts cannot be detected
  by the viewer.
- **Index status:** include `parse_status`, `score_sources`, and `applicability`
  in index entries. These fields are optional for old exports and supported by
  the list when present. Without them, a nonempty partial/failed score set in an
  old index cannot always be distinguished from a complete assessment. The list
  does not fetch every full transcript just to compute its summary.

The collection-selection bug identified in the newer `aaa/viewer` checkout does
not exist in this branch's base: the standalone viewer lists all entries without
collection tabs. No collection filtering has been introduced.
