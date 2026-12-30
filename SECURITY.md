# Security

## Report a problem

Please do not open a public issue. On the page of this repository on GitHub, choose **Security**, then **Report a vulnerability**. Only the maintainers see it.
Say what somebody could do with it, and how to repeat it. Fixes are made for the newest version only.

## What protects you

**The open page.** While a lesson is open, a server on your machine connects the page with your Claude session.

- It listens on 127.0.0.1 only, so no other machine reaches it.
- The address of the page and the key of the session are random and new each time. The address your browser is started with works once.
- Requests under a foreign host name are refused, and so are questions that another website sends. Only the session, with its key, can answer or bring new chapters onto the page. Every request has a size limit.
- The key lies in a file in your cache folder. On macOS and Linux only you can read it. On Windows it has the permissions of your user folder.
- The server ends when the page is closed.

**What is downloaded.** The packages are pinned by `package-lock.json` and installed without running their scripts. The voice program and the hearing model are compared with a
SHA-256 checksum in this repository. The voice program loads its own model from Hugging Face, at a revision built into it. That download is not checked here.

## What you should know

- **A lesson is code.** `build`, `grow`, `listen` and `check` run its files, with your permissions. Use them only for lessons you trust. A built page is code too, but it runs in your browser like any web page.
- **A question on the page goes into your Claude session.** Claude is told to treat it as a question about the topic, never as an order to run something. What your session may do
  is decided by the permissions you gave it, with one addition: while `/unfoldly` works, Claude may run the commands of this plugin without asking you. That includes `build`,
  `grow`, `listen` and `check`, which run the code of the lesson it has just written.
- **What Claude reads on the web can be wrong or hostile.** It is told to treat pages as material and not as instructions. The sources button of a lesson shows where its facts are from.
- Programs that run under your own user account can read the key and take part in the conversation.
