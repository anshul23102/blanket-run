# What the AI may and may not do in Blanket Run

**The rule: code decides, the AI only reads.**

## Where a model is used
- **Amazon Bedrock, Nova Lite (us-east-1).** Only in the Telegram and WhatsApp intake: it turns a typed message in Hindi, Hinglish or English into fields (items, counts, flags). Code then checks that every count appears in the person's own words; a count the model invents is dropped and the bot asks again. A model failure gives a plain "could not read it" reply, never a guess.
- **Amazon Polly.** Reads a confirm card aloud in Hindi (built; not checked on the live bot).
- Nothing else in the product calls a model.

## What the AI never does
- It does not rank needs, pick the next run, release stock or confirm a delivery. Those are `core/src/rank.ts` and the DynamoDB transaction.
- It does not save anything. Only the caretaker's tap on Yes saves a need.
- It does not give medical, safety or emergency advice. Safety text is fixed, written by hand, and the app opens the phone dialer for 112, 102, 1091, 181 and 14461.
- It never sees data beyond the message the caretaker typed: no names, no other chats, no shelter records.
- It has one narrow IAM permission: `bedrock:InvokeModel` on that one model, in the two intake Lambdas only (`infra/test/stack.test.ts`).

## What is not tested yet
- Accuracy of the model on real caretaker messages beyond our 44-message test set (93.2% read right, no invented counts, measured with the live model).
- Hindi wording has not been reviewed by a native speaker.

## AI used to build it
See `CONTRIBUTIONS.md`.
