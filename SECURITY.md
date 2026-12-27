# Security

Use trusted local repositories and PATH entries. Git may use local configuration and filters. Provider processes have your user permissions. Review exported prompts for sensitive content and malicious instructions.

CtxBee stores plaintext state, notes, raw eligible checkpoint text and approved prompts in ~/.ctxbee or CTXBEE_HOME. Keep it private and outside version control. Redaction is heuristic. Use .ctxbeeignore with gitignore patterns before scanning. Hidden paths and common credential names are skipped. Run privacy to inspect or delete registered project records before unregistering. Global settings and command names remain.

Direct chat saves recent completed prompts and replies in each project's plaintext `conversation.json`. The current request is sent as typed. After you allow a destination for the session, later requests to it automatically include recent CtxBee messages, including replies from other tools. Changing tools alone sends nothing. Keep credentials and sensitive information out of chat. Use `/chat` to review, and `/new` to clear local conversation history and session permissions. This cannot delete copies held by providers. Child tools can access project files directly regardless of CtxBee scan exclusions. Review their configuration and permissions before approving access.

Report vulnerabilities privately through GitHub security reporting if enabled. Omit credentials and private project data.
