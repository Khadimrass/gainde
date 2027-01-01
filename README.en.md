# Gaïndé, the restaurant's guard

**Try it: https://gainde.onrender.com/?lang=en**

[Français](README.md)

A website writes every visit in a file, the log. Nobody reads it, which is a shame: burglars leave their tracks there. Gaïndé reads it for you, spots the attacks and explains them in plain words. “Gaïndé” means “lion” in Wolof.

![A queue at the restaurant door. The old guard turns a burglar away and highlights what gave him away](docs/captures/door-en.webp)

- **The door:** real requests received by a website, replayed one by one. The guard highlights what alerted him and says what to do. When he is wrong, it says so.
- **My log:** drop your nginx or Apache file, even compressed. Everything happens in your browser: nothing is sent, and it works offline.
- **The report:** who tried to break in, how, at what time, the requests to check first, and the list of addresses to block.
- **How it works:** his exam results, his limits, and a field to try your own.
- In French and English, on computer and phone.

## Does he see right?

Share of attacks caught, against some twenty patterns like those of a small firewall:

| Exam | Simple patterns | **Gaïndé** |
|---|---|---|
| Same tools, 444 attack shapes never seen | 78.2% | **99.4%** |
| 1,684 tests written by OWASP experts, 150 rules | 18.5% | **85.5%** |
| A real site attacked in 2025, 300 attack addresses | 79.7% | **83.7%** |

The first exam is easy: the attacks come from the same tools as the lessons. In the second, each rule is judged by a model that has seen none of its tests.

The third is the most honest: 213,205 visits to an Indonesian site, labelled by researchers, taken only once with no change to the model afterwards. Against a common attack tool, **the simple patterns do almost as well**. The gap widens on OWASP's more varied attacks.

What about false alarms?

- On the 2025 site: 198 ordinary visits accused, about one in a thousand. Nearly all come from pages with an unusual address, such as `id=2023|UG4913|2025|1|B`. Simple patterns: none. These alerts were reviewed by hand.
- On 3,914 visits to another site: 0, but that site had been used to correct the model, so it proves nothing.
- On 420 harmless texts written by OWASP to look like attacks: 52% are wrongly accused. He is too wary of jargon.

## The trap in the data

The SR-BH 2020 set holds 907,814 requests. But nearly all its attacks were launched over three days, by tools that all claimed to be Firefox 70. A rule that looks only at that, understanding nothing, gets 93.8% of answers right. A model trained without noticing learns it, shows a fine score, and is worth nothing elsewhere.

So the model never reads the browser or the time. And since 250,311 SQL injections come in only 2,118 different shapes, each shape sits entirely in the lessons or entirely in the exam, never in both.

## How it is made

1. **Flatten** (`gainde/texte.py`). Attackers stack disguises: `%2527` becomes an apostrophe again. Numbers and identifiers are erased.
2. **The model** (`gainde/modele.py`). Logistic regression on pieces of two to five letters, hashed into 32,768 slots. Seven classes, one byte per weight: 229 KB.
3. **The explanation** (`frontend/src/gardien/modele.ts`). Each piece has a score. The highlighted passage is the run of letters that weighs most towards the chosen family.
4. **Behaviour** (`gainde/conduite.py`). Ten missing pages in ten minutes and hardly anything else, or ten submissions to a login page.
5. **Two languages, one answer.** Training is in Python, the site in TypeScript. 346 shared cases check that both give the same family and the same score.
6. **The site** (`frontend/`). React and TypeScript, no server. The log is read in chunks in a Web Worker, and the security policy forbids the browser from talking to any other site.

## Run

```
cd frontend
npm install
npm run dev
```

On a server, from the command line:

```
pip install -e .
python -m gainde /var/log/nginx/access.log
```

## Limits

- He reads the requested address, not what is typed into forms: a server log does not keep it.
- He warns, he does not block. He replaces neither updates nor a real firewall.
- A “200” answer to an attack does not prove it worked. The report puts it first so that you check.
- He learned mostly from a WordPress blog. A very different site may surprise him.

## Sources

- **SR-BH 2020**: Sureda Riera et al., Harvard Dataverse, [doi:10.7910/DVN/OGOIXX](https://doi.org/10.7910/DVN/OGOIXX), CC0. Labels corrected by [SR-BH2020-fix](https://huggingface.co/datasets/mattebit/SR-BH2020-fix), CC0.
- **Attack tests**: [OWASP Core Rule Set](https://github.com/coreruleset/coreruleset), Apache 2.0.
- **Log of the site attacked in 2025**: [Web Server Log Dataset](https://zenodo.org/records/20001206), Zenodo, MIT. Used for the last exam, not copied here.
- **An ordinary log, for tuning**: [elastic/examples](https://github.com/elastic/examples), Apache 2.0. Used for measuring, not copied here.
- **Fonts**: Gabarito and Nunito Sans, OFL.
- **Characters**: drawn by an AI in Subframe for this project.

In the sample log the requests are real, but the times and IP addresses are made up. They come from the ranges reserved for examples.
