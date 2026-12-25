# Security

Use trusted local repositories and PATH entries. Git may use local configuration and filters. Provider processes have your user permissions. Review exported prompts for sensitive content and malicious instructions.

CtxBee stores plaintext state, notes, raw eligible checkpoint text and approved prompts in ~/.ctxbee or CTXBEE_HOME. Keep it private and outside version control. Redaction is heuristic. Use .ctxbeeignore with gitignore patterns before scanning. Hidden paths and common credential names are skipped. Run privacy to inspect or delete registered project records before unregistering. Global settings and command names remain.

Report vulnerabilities privately through GitHub security reporting if enabled. Omit credentials and private project data.
