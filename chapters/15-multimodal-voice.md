## Multimodal Systems

So far, we have talked about text-only models. But modern AI systems work with images, audio, and video too. These are called **multimodal** systems. In simple words, a multimodal model can understand, and sometimes generate, more than one kind of data. Inside the model, each kind of data is converted into embeddings in a shared space, so that an image of a cat and the word "cat" land close together.

Examples:

- ChatGPT can look at an image and describe it.
- Whisper can take audio and transcribe it.
- Veo and Sora can take text and generate video.
- GPT-5.5 can take a screenshot of a webpage and write code for it.

In a multimodal system, the system design has a few extra concerns.

### Storage

Images, audio, and video are big. We do not store them in our regular database. We store them in **blob storage** (AWS S3, Cloudflare R2) and keep only the URL or ID in the database.

### Pre-processing Pipeline

Before sending media to the LLM, we usually:

- Resize images (LLMs only need a certain resolution)
- Convert formats (mp3 to wav for audio, mp4 to frames for video)
- Compress to reduce token cost (some image models charge per pixel)

### Token Cost

Images, audio, and video take many more tokens than text. A single high-resolution image can cost 1500 to 3000 tokens. A 1-minute audio clip can cost 1000 tokens. Cost tracking has to take this into account.

### Output Modalities

Some models output text only, but they accept images. Some models can output images, audio, or video. The architecture has to handle the right input and output channels for each model.

### Latency

Generating an image or video is much slower than generating text. A video can take minutes. So multimodal systems heavily use async processing and streaming.

### Voice and Realtime APIs

Now, let's discuss voice AI. This is a special and increasingly important multimodal case. A voice AI app (like ChatGPT Voice, a phone-based support bot, or a meeting assistant) needs three things in real time:

- **STT (Speech-to-Text):** Convert the user's voice into text.
- **LLM:** Reason about the text and produce a response.
- **TTS (Text-to-Speech):** Convert the response back into audio.

In a naive setup, we run STT to completion, then LLM to completion, then TTS to completion. The user hears nothing for several seconds. This feels broken.

In production, we use **bidirectional streaming**: STT streams text out as the user speaks, the LLM starts thinking on partial input, and TTS streams audio out as soon as the first words are ready.

```
                  bidirectional streaming
   User speaks --> STT --> partial text --> LLM --> partial text
                                                       |
                                                       v
   User hears <-- TTS <-- partial audio <----------- response
```

The transport is usually **WebRTC** (a browser-native protocol designed for real-time audio and video), **WebSocket** (a long-lived two-way connection), or **SIP** (the standard protocol used by phone networks to set up voice calls). Plain HTTP cannot keep up.














Modern providers expose **Realtime APIs** that bundle all three: OpenAI Realtime API, Amazon Polly Bidirectional Streaming, Deepgram Voice Agent, Inworld, Soniox, x.ai Voice. These collapse STT, LLM, and TTS into a single low-latency pipeline.

Latency targets in voice AI are tight. End-to-end speech-to-speech latency under 800 ms feels conversational. Above 1.5 s feels broken. This is much tighter than text chat.

The most important metric for a voice agent is **Voice-to-Voice Latency**, which is the time between the moment the user stops speaking and the moment the user hears the first sound of the agent's reply. Let's see where every millisecond goes in a cascaded pipeline with a target of 800 ms:

| Stage                               | Target              | Notes                                                  |
| ----------------------------------- | ------------------- | ------------------------------------------------------ |
| Network: user to server (audio in)  | 30 to 80 ms         | Depends on distance. Deploy in regions close to users. |
| Turn detection wait                 | 150 to 300 ms       | Dynamic silence threshold with semantic model.         |
| STT final transcript                | 50 to 150 ms        | Streaming STT has most words ready already.            |
| LLM time to first token             | 150 to 300 ms       | Small fast model, prompt caching, short context.       |
| LLM first sentence complete         | 100 to 200 ms       | Streaming tokens, first sentence is short.             |
| TTS time to first audio byte        | 80 to 200 ms        | Streaming TTS.                                         |
| Network: server to user (audio out) | 30 to 80 ms         | Plus jitter buffer on client.                          |
| **Total**                           | **600 to 1,300 ms** | Target 800 ms at p50, under 1.2 s at p95.              |

Here, we can notice that there is no single stage that we can ignore. A few rules to remember:

- **Stream everything.** Never wait for a full transcript, a full LLM reply, or a full TTS output.
- **Overlap stages.** While TTS speaks sentence one, the LLM writes sentence two.
- **Co-locate.** Keep the orchestrator, STT, LLM, and TTS in the same data center. Every network hop between them adds 10 to 50 ms.
- **Warm connections.** Keep connections to STT and TTS already open before the call starts.
- **Pre-generate the greeting.** The first line is always the same, so we cache its audio and play it instantly.
- **Fillers buy time.** A quick "Sure, let me check" makes a 2-second tool call feel fine.









Other voice-specific concerns:

- **Voice activity detection (VAD):** Knowing when the user has stopped speaking so the model can start thinking.
- **Interruption handling (barge-in):** What happens when the user starts speaking before the agent is done. We must cancel the LLM and TTS streams, tell the client to drop the audio it has buffered but not yet played, and cut the agent's last turn in the history to only the words the user actually heard. Otherwise, in the next turn, the LLM thinks the user heard things they never heard.
- **Diarization:** Knowing which speaker said what in a multi-person call.
- **Noise and accent robustness:** STT quality drops fast in noisy environments and with non-standard accents.
- **Language switching:** Many callers speak two or more languages and switch in the middle of a call, so an agent locked to one language writes down nonsense.
- **Emotion and tone:** Once the voice becomes text, the agent loses how the caller feels, and a cheerful reply to an upset caller makes them feel unheard.
- **Spoken replies:** The caller hears the reply instead of reading it, so markdown, bullet points, links, and long paragraphs do not work.
- **Tool calls on a call:** The agent often has to look up an order or book a slot while the caller is on the line.
- **Structured inputs:** Dates, phone numbers, order IDs, and addresses must come out exactly right, but the caller speaks them freely over a noisy line.
- **How the agent speaks:** Plain text makes the TTS engine guess how to read dates, numbers, IDs, and names, and where to pause.
- **Names and brands:** A TTS model guesses how to say a rare name or a new brand from its spelling, and the guess is often wrong.
- **Domain words:** An STT model often mishears rare words like product names, medicine names, and people's names, because they rarely appear in the speech it learned from.
- **Misheard information:** The STT model can hear "fifty" instead of "fifteen" or "N" instead of "M", and the LLM cannot know that the text is wrong.
- **Long calls:** A call can go on for 30 minutes, and sending the full history to the LLM on every turn makes each reply slower and costlier, and important facts get buried.
- **Many specialized agents on one call:** One big agent with long instructions and many tools gets confused and slow, so a big voice system splits the work across specialized agents, like a Greeter, an Orders agent, and a Billing agent.
- **Ending the call:** A phone call must be ended on purpose. If the agent hangs up too early, the caller has to call again, and if it never hangs up, it keeps paying to talk to nobody.
- **Evaluation:** A voice agent can fail even when every sentence the LLM writes is perfect, because the STT can mishear a word, the TTS can say a name wrongly, or the reply can arrive too late.
- **Testing before launch:** Calling the agent by hand after every prompt or model change cannot cover every kind of caller, accent, and noise level.
- **Production metrics:** A voice agent can look good on one number and still fail the caller, for example a high containment rate that hides callers who hung up in frustration.
- **Debugging a bad call:** When a user complains, the complaint tells us only the symptom, and many steps (STT, turn detection, LLM, tool, TTS) can give the same symptom.
- **Safety on a live call:** Anyone can call a public phone number, and once the agent speaks a sentence, the caller has already heard it, so a bad reply or a wrong action cannot be taken back.

There are two big ways to build a voice agent: the **cascaded pipeline** (STT -> LLM -> TTS) and a single **speech-to-speech** model that takes audio in and gives audio out. Let me tabulate the key differences for your better understanding.

| Aspect                         | Cascaded Pipeline (STT -> LLM -> TTS) | Speech-to-Speech Model                |
| ------------------------------ | ------------------------------------- | ------------------------------------- |
| Voice-to-voice latency         | 700 ms to 1.2 s (heavily optimized)   | 300 ms to 600 ms                      |
| Emotion and tone understanding | Lost when converting to text          | Preserved                             |
| Control over what is said      | Full, text can be checked first       | Limited                               |
| Guardrails and redaction       | Easy                                  | Hard                                  |
| Tool calling                   | Mature and reliable                   | Supported, but less mature            |
| Debugging and evaluation       | Easy, transcript at every stage       | Hard, audio in and audio out          |
| Cost per minute                | Lower                                 | Higher                                |
| Best for                       | Support, banking, healthcare          | Companions, tutors, casual assistants |

We use the **cascaded pipeline** when we need control, compliance, tools, and low cost. This is the default for most business use cases. We use **speech-to-speech** when the natural feel of the conversation is the product itself.




Voice AI is showing up in more and more products in 2026, from phone bots to live meeting assistants, so the design patterns above are worth knowing.

### Edge AI and On-Device Inference

Now, let's flip the picture. So far we have assumed the model runs in the cloud. But more and more apps run small models directly on the device - a phone, a laptop, a watch, a car. This is **Edge AI**.

Examples: Apple Intelligence runs a small foundation model on-device for many features. Gemini Nano runs on Pixel phones. Llama 3.2 1B and 3B were specifically designed for edge.

Why run on the device:

- **Privacy:** The data never leaves the device.
- **Latency:** No round trip to a server.
- **Cost:** No GPU bill.
- **Offline:** Works without internet.

The catch:

- Edge devices have very little memory and compute. We use Small Language Models (SLMs) of 1B to 8B parameters, heavily quantized to 4-bit or even 2-bit, and often trained with Knowledge Distillation from a bigger model.
- Battery life is a real constraint.
- Updates have to be pushed through app updates instead of model rollouts on a server.

A common pattern is **hybrid AI**: the small on-device model handles easy and private requests, and falls back to a cloud model for hard or non-private requests. This is exactly how Apple Intelligence is designed.

```
        [ User's question ]
                |
                v
     [ Small model on the device ]
                |
        Can I handle this?
                |
        +-------+-------+
        |               |
       Yes              No
        |               |
        v               v
   [ Answer on     [ Send to the big
     the device ]    cloud model ]
```

Here, we can see that most questions get answered right on the device, quickly and privately. Only the difficult ones travel to the cloud. A voice assistant works exactly like this: "set a timer for ten minutes" never touches the internet, but "write me a poem about the monsoon" goes to the cloud. And when the network is gone, the device can still handle the simple things instead of failing completely.

The device can also help train the model without giving away its data. With federated learning, each device trains the shared model on its own data and sends back only the learned update, never the raw data.

When designing an AI system, ask: which parts of the workload can run on the device?
