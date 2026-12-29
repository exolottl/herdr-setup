# brother-eye

Pranav's local-only workspace for security practice and OSINT (~/Projects/work/personal/brother-eye).
- The model: mlx-community/Huihui-Qwen3.5-4B-Claude-4.6-Opus-abliterated-4bit, served by vMLX (MLX Studio app) on 127.0.0.1:11480 in the space's `vmlx` tab. The flags are in `./serve-model`: prefix cache, thinking off, q8 KV, 262K prompt limit.
- Front end: opencode (~/.config/opencode/opencode.json, provider mlx-studio). `./bat` starts both.
- No herdr agents in this project. Scope rules are in the folder's README.md and AGENTS.md.
