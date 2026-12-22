# Analysis Mentor review

Reviewed 2026-12-22. Use **Reverse Engineering → Analysis Mentor** with a selected instruction. All eight lessons work with the model off. The byte range comes from the current listing. Instruction effects, inferred boundaries, modeled paths, retained references and the exact loop interpretation reuse the static engines. The draft review is a wording checklist with a 500-character limit. It cannot verify a claim. No analyst draft becomes evidence automatically.

## Local model

BAS Topics 1 uses the project's MIT license. Its [48 labeled English questions](../src/engines/re/mentor.txt) are original synthetic examples. A CPU worker fits a three-nearest-neighbor classifier using binary term frequencies, smoothed inverse document frequencies and cosine similarity. Neighbors vote with squared similarity. The model abstains on weak or closely divided matches. This is topic selection only. Common vocabulary, spelling changes, mixed questions and other languages can produce poor results. The regression set checks representative questions and rejection behavior. No general accuracy claim is made.

**Approve model download** starts a same-origin worker with the 2,222-byte corpus embedded. Offline it comes from the package on loopback. Progress indicates download and verification stages. The browser does not expose a worker transfer byte counter here. Before fitting, the worker verifies the corpus SHA-256 against the [pinned digest](../src/engines/re/topics.ts). Review all examples and update the pin and tests together for a new revision. The offline inventory additionally checks the worker file. A compromised origin could replace code and pins together.

**Suggest lesson** submits only the typed question, up to 256 characters. The only possible prediction is a reviewed topic or no match. The model never receives bytes, paths, symbol names, findings or the draft. The view renders a static explanation separately. No commands, tools or network access are exposed. A ten-second deadline terminates a stuck operation. Cancellation, removal, navigation away and Clear Session terminate the worker. Application storage usage for models is zero. Browser caches, packages and released memory remain outside this guarantee. WebGPU detection is an optional adapter check and does not gate CPU guidance.

## Alternatives

- [WebLLM](https://github.com/mlc-ai/web-llm) is an Apache-2.0 WebGPU runtime. Its [model deployment](https://webllm.mlc.ai/docs/user/advanced_usage.html) involves compiled model libraries and split weights. A release would need version-matched TVM and Wasm builds, reviewed scripts and transitives, independent artifact pins, notices, memory budgets and a loader that respects our connection policy. The decoder's Wasm permission does not extend to other workers.
- [Transformers.js](https://huggingface.co/docs/transformers.js/en/custom_usage) can disable remote models and configure local assets. A future review would still need to cover the backend, tokenizer, Wasm, model conversions, asset loading, cache lifetime and license notices for each pinned version.
- [Chrome's Prompt API](https://developer.chrome.com/docs/ai/prompt-api) uses a browser-managed Gemini Nano download. This does not give the app control over the exact model digest, distribution or removal across the three supported engines.
- [Qwen2.5 0.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct) declares Apache-2.0. Preserve license and applicable notices, identify changes and independently verify any derivative and tokenizer before considering redistribution. No third-party weights were obtained.

Keep the bounded classifier. A generative engine would require separate dependency approval, current maintenance and supply-chain review, grounding evaluation and security review. No external runtime, cloud fallback or additional CSP permission was introduced.

## Reference scope

The four Windows entries paraphrase Microsoft's [ReadFile](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-readfile), [WriteFile](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-writefile), [CloseHandle](https://learn.microsoft.com/en-us/windows/win32/api/handleapi/nf-handleapi-closehandle) and [GetLastError](https://learn.microsoft.com/en-us/windows/win32/api/errhandlingapi/nf-errhandlingapi-getlasterror) documentation. The lesson distinguishes an image-wide name match from execution at the selected instruction.
