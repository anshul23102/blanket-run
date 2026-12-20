# Final video narration (2:42)

Spoken text of the submitted demo video, 13 blocks, one per screen clip. Narration is an AI voice cloned from the author's own recordings (disclosed in the YouTube description and the writeup).

**1.** On cold nights in Delhi, shelters run short of blankets while donated ones sit somewhere else. This is Blanket Run. It moves blankets and winter items from collection points to night shelters, with no double claims. The hard part is keeping stock accurate when two volunteers claim the same bundle, or a shelter's needs change mid-route.

**2.** As a coordinator, the Dashboard says what to do first, worked out by code, with the official weather warning and live Delhi weather. The Needs page ranks every request by cold, what is missing and who is there. Shelters are real. Needs are simulated.

**3.** The Map shows the one hundred eighty-three shelters with a published location, plus collection points and street spots. Districts shows DUSIB's real report: two hundred ninety-two shelters have a figure.

**4.** As a volunteer, Runs lists open runs. Take one, and it is yours. Every run shows the helplines, and one tap opens your own dialer. We never place calls for you.

**5.** At a shelter, the caretaker taps a quick request, reads it back, and says yes, with six seconds to cancel. If the request changes while a volunteer is on the road, their phone says the plan has changed, and sends them to the next need.

**6.** Stock shows what each collection point holds, and how many nights each item will last.

**7.** Here is the guarantee. Fifty claims hit ten blankets at the same moment, on the real AWS database in Sydney. Exactly ten win, and stock ends at zero. One DynamoDB transaction makes that certain.

**8.** The Directory lists helplines and organisations, each marked by how well its source is verified. Help puts the life-saving numbers first.

**9.** No phone? A printed token card lets any helper file a request. Counts only. No names.

**10.** The Recorded night replays the fifteenth of January on the real shelters, with simulated needs.

**11.** Caretakers can also message our Telegram bot in Hindi or Hinglish. Bedrock only reads the message. Code checks every number against the text.

**12.** All serverless, in Sydney, with Bedrock in us-east-1. API Gateway and Lambda take every claim. Amplify hosts the app. Bedrock Nova reads messages. DynamoDB is the source of truth, in one CDK stack.

**13.** It is not piloted yet, and it sends no alerts to a closed app. But it works today. Try it, no sign-in. The code was written with Claude Code.
