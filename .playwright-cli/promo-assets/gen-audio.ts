import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

const outDir = '.playwright-cli/promo-assets/audio';
fs.mkdirSync(outDir, { recursive: true });

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const segments = [
  {
    id: 'seg1',
    slotSec: 8,
    text: 'في زحمة الحياة اليومية، ضماناتك تستاهل اللي يحميها ويحفظ حقوقك. عشان كذا جيناك بتطبيق ضماني الذكي.',
  },
  {
    id: 'seg2',
    slotSec: 12,
    text: 'تطبيق واحد ذكي يجمع لك كل ضماناتك في مكان واحد. من خلال لوحة تحكم واضحة، تعرف كم ضمان عندك نشط، وكم واحد قرب ينتهي، وكم ضمان منتهي يحتاج مراجعة، مع إجمالي قيمة مشترياتك بالريال.',
  },
  {
    id: 'seg3',
    slotSec: 12,
    text: 'وداعاً للفواتير الورقية المبعثرة. صوّر الفاتورة أو امسح الباركود مباشرة من جوالك، والتطبيق يحفظ الضمان تلقائياً. ويدعم قراءة فواتير هيئة الزكاة والضريبة والجمارك عبر رمز ZATCA، حتى بدون اتصال بالإنترنت.',
  },
  {
    id: 'seg4',
    slotSec: 12,
    text: 'ما عاد تفوتك مهلة استبدال أو صيانة. التطبيق ينبهك قبل انتهاء الضمان بوقت كافي. وإذا واجهت مشكلة مع المتجر أو الوكيل، تقدر تنشئ مطالبة رسمية بضغطة زر، جاهزة للإرسال.',
  },
  {
    id: 'seg5',
    slotSec: 10,
    text: 'وفي قسم اعرف حقك، تلقى ملخصاً مبسطاً لأهم حقوقك وفق أنظمة وزارة التجارة السعودية، مثل سياسة الاستبدال والاسترجاع خلال سبعة أيام، وشروط الضمان والصيانة والإصلاح.',
  },
  {
    id: 'seg6',
    slotSec: 6,
    text: 'ضماني الذكي... ضمانك في جيبك. احمِ حقك كمستهلك، وحمّل التطبيق الحين.',
  },
];

async function generateOne(seg: (typeof segments)[number]) {
  const wavPath = path.join(outDir, `${seg.id}.wav`);
  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.8-flash-lite-tts',
    input: [
      {
        type: 'text',
        text: seg.text,
        annotations: [
          {
            type: 'speech_metadata',
            style:
              'Warm, calm, friendly, reassuring Saudi Gulf Arabic narrator voice. Speak smoothly at a relaxed, unhurried pace with gentle half-second pauses at ellipses and periods. Not loud or overly promotional.',
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language: 'ar-SA',
          voice: 'Charon',
        },
      ],
    },
    store: false,
  });

  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error(`No audio data returned for ${seg.id}`);
  }
  const buf = Buffer.from(audio.data, 'base64');
  fs.writeFileSync(wavPath, buf);
  console.log(`Generated ${wavPath} (${buf.length} bytes)`);
}

async function main() {
  for (const seg of segments) {
    let lastErr: unknown;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        await generateOne(seg);
        lastErr = undefined;
        break;
      } catch (err) {
        lastErr = err;
        console.warn(`Retry ${attempt} failed for ${seg.id}:`, err);
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
    if (lastErr) throw lastErr;
  }
  console.log('ALL TTS SEGMENTS READY');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
