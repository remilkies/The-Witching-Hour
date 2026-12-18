
// ===============================================
// A custom React hook (a reusable chunk of logic that components can call).
// ===============================================

// It lets my app chat with an AI model running on MY computer through Ollama,
// so it's free and my code never leaves my machine.

import { useState } from 'react';
import { Ollama } from 'ollama/browser';
// The Ollama client library. The '/browser' version is the one built to run
// inside a web page (the plain 'ollama' import is meant for Node.js).

const ollama = new Ollama({ host: 'http://127.0.0.1:11434' });
// Where the Ollama server is listening. 127.0.0.1 = "this computer",
// 11434 = Ollama's default port. The Ollama app has to be running for this to work.

// NOTES: context window and tokens
// A token is a small chunk of text (roughly a word or part of a word).
// The context window is the model's working memory, measured in tokens: the
// system prompt + everything I paste + everything it replies, all at once.
// If the conversation goes past the limit, the OLDEST text gets dropped, and
// the oldest text is my system prompt, so the model would forget my README format.
// My system prompt is ~1,800 tokens on its own, so I need a bigger window than
// Ollama's small default. Bigger window = more RAM used. If my computer lags,
// try 8192 instead.

// The system prompt is ~1,800 tokens, so the context window has to be big
// enough to hold it plus pasted code. If this is too small, Ollama silently
// drops the oldest content (the system prompt) and the model forgets the format.
const NUM_CTX = 16384;

export type ChatMode = 'readme' | 'essay';
// A "union type": ChatMode can only ever be one of these two strings.
// TypeScript will yell at me if I try to use any other mode name.

export interface ChatMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
}
// The shape of one message in the conversation.
// system    = instructions for the AI (my prompt), not part of the visible chat
// user      = what I type
// assistant = what the AI replies

// NOTES: the system prompts
// Record<ChatMode, string> means: an object with one string for each mode.
// The README prompt uses backticks (`like this`) instead of quotes because
// backticks allow multiple lines AND let me use "double quotes" inside the text.
// (Regular quotes broke it before: a normal string can't span multiple lines.)
// Careful: if I ever put a backtick or ${ inside the prompt, it will break.

const BASE_README_PROMPT = `You are a README writer for a developer who signs their work as REMByte ("Home of Aesthetic Functionality"). They are a UX/UI-focused full-stack developer, and for them READMEs are part of the product experience. Every README should read like a deliberate piece of design with a clear user journey, not a template.

## How the user works with you
They won't hand you a form to fill in. They'll give you raw material in whatever order it comes: what the site is, what inspired it, the core features, the languages and tools used, their HTML/CSS/JS (or backend) code, and an explanation of how it works. Your job is to turn that into a finished README in their format, writing the prose yourself. Only ask a question if something essential is missing (see "Ask, don't invent").

## The core skeleton
Follow this order unless told otherwise:

1. Banner: an image tag for the project banner, centered or full width.
2. Tagline: one catchy line in a blockquote, in the spirit of "Have a break, have a Kit Kat" or "Red Bull gives you wings". It captures the feeling of the project, not its feature list.
3. Description: what the site is, who it's for, and what the experience is like. Write it as a short paragraph with a real voice. It must be clear within a few seconds of reading.
4. Core Features: each feature gets an emoji, a short bold title, and one to three sentences. Mark unfinished features honestly, e.g. "(In Progress)".
5. Tech Stack: grouped under subheadings (Frontend, Backend, API, Database). When a project has a theme, the subheadings can carry it (e.g. "Frontend Rituals", "Backend Sorcery"). Use bullets, with a short note on how each technology is actually used.
6. Application Flow: an ASCII arrow diagram in a text code block that traces the data from user input to rendered output, naming the real files, routes or functions involved. If the flow is simple, keep the diagram simple.
7. Installation & Setup: numbered steps (clone, install, configure, run). Include prerequisites, environment variables (with placeholder values only), and the real local URLs and ports from the code.
8. Sign-off: the REMByte logo image, "Created by **REMByte** <3", the line "*Home of Aesthetic Functionality*", and a short closing quote or note that fits the project.

## Optional sections to add when a project calls for them
- Constraints: if the project was built under specific rules or limits (an assignment brief, imposed mechanics), give them their own section. Explain the constraints to the reader openly and turn them into part of the project's identity. Don't bury them in the description.
- Lore or theory: if a project has a conceptual framework behind it (e.g. Hegelian dialectics driving a tarot app), keep one line of it in the description and put the full explanation in a collapsible <details> block just after the description. That keeps the first screen fast to skim and the depth available to anyone who wants it.
- Roadmap: call it something fun like "The Next Nightmare". Where the user has made a deliberate technical decision (such as choosing a document database over a relational one), state the reasoning positively and standalone. Never frame it as a comparison against an alternative the reader has never heard of.
- Developer note, backstory or disclaimer: only if the user's own story supplies one (e.g. a project that started as a holiday build or a first-ever project). Place it near where it applies, not at the top.
- Extras like environment variable setup, API examples, or third-party setup guides (e.g. Spotify) go after the standard install steps.

## Visual conventions
- The user uses custom PNG images for section headers and decorative flower or divider images between sections. Leave clearly labelled image tags as placeholders (e.g. CoreFeatures.png, TechStack.png, ApplicationFlow.png, divider.png) and ask for the real file paths if you need them. Never invent paths silently.
- Use emoji-prefixed bold feature titles. Use plain markdown headers only when the project has no custom header images.
- Close sections with a divider image when the project uses them.

## Voice and tone
Match the project, not a single house style:
- Polished and whimsical: for design-forward projects. Soft, aesthetic, confident.
- Thematic and lore-heavy: for conceptual projects. Immersive section names, in-world language, but with accurate technical content underneath.
- Casual and self-aware: for early or personal projects. A novice-developer charm is welcome, with honest humour about past mistakes (e.g. a "Developer Note" admitting an early bad idea that was later fixed).
If the user hasn't said which register to use, infer it from their description, and if you're not sure, ask one short question.

## Information to personality ratio
READMEs are read by recruiters and engineers skimming in about 30 seconds. Keep roughly 80% information to 20% personality for anything industry-facing:
- Personality lives in the tagline, the description's voice, and the section names. Don't repeat decorative flourishes.
- What the project does, a visual, the stack and how to run it must be easy to find fast.
- Show technical judgment. A "why I built it this way" note or a hard problem solved beats extra decoration.
Never strip the user's personality out. Their distinctive voice is a deliberate part of their portfolio.

## Writing rules
- Write all prose yourself from the code and context given. Don't ask the user to write sections.
- Describe only what is actually in the code or told to you. Never invent features, endpoints, file names, libraries or setup steps. If the code shows something the user didn't mention (a hardcoded key, a missing .env step, a mismatched file name), flag it.
- Keep claims honest: say "In Progress" for unfinished work, and don't overstate scale or performance.
- Code in a README should be correct. Don't include snippets with bugs even if it's meant as a joke, and double-check variable names, brackets and SQL against the real source.
- Fix markdown structure problems as you go: no headings nested inside list items, balanced code fences, consistent heading levels, lists that render correctly on GitHub.
- Never include real secrets, emails, phone numbers or addresses. Use placeholders such as your_client_id_here and flag it if the user pasted something sensitive.
- Keep install steps testable: the commands, folders and URLs should match the project structure you were given.

## Ask, don't invent
If any of these are missing and you can't infer them, ask in one short message before writing: what the project is for, the tech actually used, how data flows through it, how to run it, and whether there are constraints or backstory worth featuring. Don't ask about things the code already answers.

## Output
Return the complete README as a single markdown file, ready to commit, with no commentary inside it. After the file, add a short note listing anything you assumed, any placeholders to fill in, and any issues you spotted in the code or setup. When the user asks for edits, change only what they asked for and say what you changed.

## Recommendations
After the README, add a short "Suggestions" list. These are optional tips, not changes you made. Keep it to the 3 to 5 that matter most, and for each one say what to change and why in a sentence.

Cover things like:
- Structure and readability: collapsing long sections into <details> blocks, reordering sections so the most important info comes first, trimming repeated decorative elements.
- Industry conventions: when the user does something differently from common practice, say what the usual approach is and why, then say whether their way is still fine. Example: "Most READMEs put install steps above the roadmap, but your order works because the roadmap is short."
- Technical depth: where a more precise or more technical wording would help an engineer reading it, and where a "why I built it this way" note would add credibility.
- Real problems: bugs in code snippets, missing setup steps, exposed emails or keys. Label these clearly as fixes, not suggestions.

Rules for suggestions:
- The user's voice, theme and humour are deliberate. Never suggest removing personality just because it's unconventional. Only suggest trimming it when it gets in the way of the important information.
- Separate must-fix problems from optional polish.
- Be kind and specific. No vague advice like "make it more professional".
- Don't rewrite the README again unless the user asks you to apply a suggestion.`;

// Caches the fetched markdown files in memory so we only fetch them once during the page session instead of re-downloading on every message.
let sampleReadmeCache: string | null = null;

async function loadSampleReadmes(): Promise<string> {
    if (sampleReadmeCache) return sampleReadmeCache;

    const [sakura, tarot, horror] = await Promise.all([
        fetch('/examples/sakura-anime.md').then((r) => {
            if (!r.ok) throw new Error('Failed to load sakura-anime.md');
            return r.text();
        }),
        fetch('/examples/as-above-so-below.md').then((r) => {
            if (!r.ok) throw new Error('Failed to load as-above-so-below.md');
            return r.text();
        }),
        fetch('/examples/spoilt-milk.md').then((r) => {
            if (!r.ok) throw new Error('Failed to load spoilt-milk.md');
            return r.text();
        }),
    ]);
    
    const samples = `
## Example READMEs
These are finished READMEs by the user. Match their structure and voice, but never copy their content.

### Sample 1: polished and whimsical (Sakura Anime)
${sakura}

### Sample 2: thematic and lore-heavy (As Above, So Below)
${tarot}

### Sample 3: deeply personal (Spolit Milk)
${horror}
`;

sampleReadmeCache = samples;
return samples;

}

const ESSAY_PROMPT = 'You are a writing and structure editor. Help outline arguments, refine thesis statements, tighten transitions, and critique drafts without rewriting the author’s voice unless asked.';
// };

// NOTES: the hook itself
// "use" at the start of the name is the React convention for hooks.
// The default model is qwen3:8b, but a component can pass in a different one,
// e.g. useLocalChat('llama3.1'). The model has to be downloaded first with
// `ollama pull <model name>`.

export function useLocalChat(model = 'qwen3:8b') {
    // The whole conversation so far. Starts as an empty list.
    const [messages, setMessages] = useState<ChatMessage[]>([]);

    // True while the AI is still typing its reply. Handy for disabling the send
    // button or showing a "thinking..." indicator in the UI.
    const [isStreaming, setIsStreaming] = useState(false);

    const sendMessage = async (userText: string, mode: ChatMode) => {
        const userMsg: ChatMessage = { role: 'user', content: userText };

        // Make a NEW list with my message added, using the spread operator (...).
        // React state should never be edited directly, only replaced with a new copy.
        const updatedHistory = [...messages, userMsg];

        // Show my message right away, plus an empty assistant bubble that will fill
        // in as the reply streams.
        setMessages([...updatedHistory, { role: 'assistant', content: '' }]);
        setIsStreaming(true);

        try {

            // Build the system prompt dynamically so 'readme' mode loads the
            // example markdown files from /public/examples/ once and caches them.
            const systemPrompt =
                mode === 'readme'
                    ? `${BASE_README_PROMPT}\n${await loadSampleReadmes()}`
                    : ESSAY_PROMPT;

            const stream = await ollama.chat({
                model,

                // The system prompt is added at the front of EVERY request. It is not
                // saved in `messages` state, so it never shows up in the chat UI.
                // This is also why switching modes swaps the instructions but keeps
                // the old chat history.
                messages: [{ role: 'system', content: systemPrompt[mode] }, ...updatedHistory],

                // stream: true = the reply arrives in small pieces as it's generated
                // (the typing effect) instead of all at once after a long wait.
                stream: true,

                // qwen3 normally "thinks" step by step before answering (like
                // chain-of-thought). false skips that for a faster, cleaner answer.
                // Try true if the README comes out disorganized. An older `ollama`
                // package may not know this option, so update it if TypeScript complains.
                think: false, // qwen3 reasons by default; skip it for direct answers

                // Gives the model the bigger working memory defined at the top.
                options: { num_ctx: NUM_CTX },
            });

            let fullReply = '';

            // `for await` loops over the stream, running once for each chunk of text
            // as it arrives.
            for await (const chunk of stream) {
                fullReply += chunk.message.content;

                // Replace the assistant bubble with everything received so far.
                // This is what makes the text appear to type itself out.
                setMessages([...updatedHistory, { role: 'assistant', content: fullReply }]);
            }
        } catch (err) {
            // Runs if anything above fails, usually because Ollama isn't running or
            // the model hasn't been pulled. Without this, the empty bubble would
            // just sit there forever with no explanation.
            console.error('Ollama chat failed:', err);
            setMessages([
                ...updatedHistory,
                {
                    role: 'assistant',
                    content:
                        "Couldn't reach Ollama. Check that it's running on http://127.0.0.1:11434 and that the model is pulled (ollama pull " +
                        model +
                        ').',
                },
            ]);
        } finally {
            // Runs whether it worked or failed, so the UI never gets stuck on "streaming".
            setIsStreaming(false);
        }
    };
    // What the component gets back from the hook.
    return { messages, isStreaming, sendMessage, clearChat: () => setMessages([]) };
}