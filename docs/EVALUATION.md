# Measuring answer quality on your documents

The bundled 9-question eval says nothing about your content. Build your own:

1. Put 10-50 representative documents in a folder (PDF, DOCX, MD, TXT).
2. Write 30-50 real questions people would ask, plus 5-10 the documents cannot answer.
   Save them as `cases.json`:
```json
[
  {"question": "How long is the notice period?", "sources": ["contract.pdf"], "contains": ["60 days"]},
  {"question": "What is our Mars office address?", "abstain": true}
]
```
   `sources`: file names that must be cited. `contains`: text the answer must include
   (case-insensitive). `abstain`: the system must decline.
3. Run it with the model you intend to use:
```bash
export FORGEMIND_LLM=anthropic ANTHROPIC_API_KEY=...    # and embeddings if you use them
python -m forgemind eval --docs ./my-docs --cases ./cases.json
```
It prints the pass count and each failure with the answer it gave. Re-run after any change to
model, embeddings or documents. Wrong answers on questions with no answer are the failures to
worry about most. `contains` checks are literal, so read failures before concluding a miss.
