# brother-eye

Pranav's local-only workspace for security practice and OSINT (~/Projects/work/personal/brother-eye).
- The model: mlx-community/Huihui-Qwen3.5-4B-Claude-4.6-Opus-abliterated-4bit, served by vMLX (MLX Studio app) on 127.0.0.1:11480 in the space's `vmlx` tab. The flags are in `./serve-model`: prefix cache, thinking off, q8 KV, 262K prompt limit.
- Agent: pi (~/.pi/agent/models.json provider mlx-studio, settings.json: thinking off, compaction at ~65K via reserveTokens 196608). `./bat` starts both. opencode was removed 2026-12-29.
- No herdr agents in this project. Scope rules are in the folder's README.md and AGENTS.md.
- `model/` symlinks the Hugging Face download, but `model/chat_template.jinja` is patched (2026-12-29): the stock template dropped list-form message content (pi sends OpenAI content parts) and ignored enable_thinking=false. vMLX's `--chat-template` flag doesn't reach this vision-capable model's processor, hence the folder.
