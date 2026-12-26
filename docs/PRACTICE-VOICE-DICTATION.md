# Public Scribe voice practice — synthetic only

The public Scribe now opens in Voice dictation mode. It retains the fixed
sample-encounter workflow as a separate tab and links to the independently
locked clinical staff entry. It does not activate the clinical backend,
database, paid API or existing healthcare vendor credentials.

## How to practice
Open /workspace?view=scribe (or /scribe). Acknowledge fictional-only use.
If using browser voice, also acknowledge that the browser may transmit audio
to its own speech provider. Select Start recording, speak after Listening
appears, then stop and review the transcript and automatically generated draft. For automatic local SOAP
formatting, explicitly say "Subjective section", "Objective section",
"Assessment section", "Plan section" before each set of facts. Alternatively,
dictate to a selected section. The optional narrative organizer proposes verbatim placements only for clearly
worded statements; ambiguous text remains unassigned for human review.
No diagnosis, exam value, or treatment is inferred. Correct the
editable sections and review the unsigned fictional draft. A built-in fictional
example and typed transcript are available without microphone access.
Acknowledge both notices before browser-managed audio recognition.

Choose one of five encounter templates for documentation prompts, not automatic
findings. Dictate successive sections or an entire encounter. Each new recording
is separated from earlier source text. After manual edits, separate new recordings
can be appended without replacing the edits; earlier source changes require
a deliberate rebuild. Review missing sections and suggested placement, manually
assign ambiguous text, and copy or download a labeled fictional unsigned text/PDF.
There is no clinical completeness validation or medical necessity determination.

## Data and limits
- Fictional input only. Real patient records, identifiers and recordings are
  prohibited in this public workspace. Browser voice is not a healthcare-approved
  service and its provider may process audio remotely. It is different from
  the independent clinical mode, which remains subject to hosting and vendor BAA
  verification and approval.
- Use Web Speech API SpeechRecognition or webkitSpeechRecognition; local mode
  is offered only when the browser exposes the on-device API and reports the
  English language pack available (or permits installation). No automatic
  switch from on-device to browser/remote recognition. No new paid provider,
  API key, package, or external MAJClinic request is used.
- Text, interim speech results, edited drafts and fictional review state remain
  in component memory only. No MAJClinic persistence, upload, PHI request,
  local storage, analytics addition, medical signature or billing action.
  Browser/operating-system speech provider handling is outside MAJClinic's
  control and disclosed before browser-mode recording. Copy requires a direct
  click. Microphone shuts down on stopping, hiding page, reset or unmount.
- 90 seconds maximum recording with explicit restart; 12,000 character transcript.
  No automatic recording or automatic cloud fallback. A browser may stop earlier.
  Recognition availability and accuracy vary by browser/device/network; mobile
  Android/iOS microphones and speech engines require human verification.
- The local formatter preserves documented content, does not offer ambient AI
  interpretation, and treats unsupported structure as missing/unassigned.
  Test with fiction only; never use its output as a real clinical note.

Reference: MDN SpeechRecognition https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition
and processLocally https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/processLocally.

The note editor has explicit Type notes and Record voice modes. In typing
mode, acknowledge fictional-only use and open a blank SOAP draft, or type
a narrative and generate a draft. Switching input methods preserves the
in-memory note, and new dictation can be added without replacing typed text.
Export before leaving the Scribe workspace. No patient record is created.

The Telehealth tab shares the fictional appointment state with Schedule.
It supports check-in, readiness checks, a local rehearsal room and completion,
with a Scribe handoff. Optional camera/microphone device testing only previews
the user's own devices locally, after an explicit click and browser permission.
No media is recorded or transmitted; tracks stop when the preview ends or
the component/page leaves. No real video session or appointment is created.
The public legacy routes are redirected to their corresponding sample module;
actual clinical and payer backend approval guards are unchanged.
