const express = require('express');
const { Mistral } = require('@mistralai/mistralai');
const fetch = require('node-fetch');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

// API İstemcileri
const client = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });
const WAVESPEED_API_KEY = process.env.WAVESPEED_API_KEY;

/**
 * Wavespeed.ai üzerinden FLUX.1 [schnell] ile görsel oluşturma
 */
async function generateWavespeedImage(prompt) {
    // Komut kelimelerini temizle
    const cleanPrompt = prompt.replace(/resim|görsel|çiz|oluştur|yap|image|generate/gi, '').trim();
    
    // Wavespeed / Fal.ai standart endpoint yapısı
    const API_URL = "https://api.wavespeed.ai/v1/flux-schnell"; 

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${WAVESPEED_API_KEY}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                prompt: `${cleanPrompt}, high quality, 4k resolution, cinematic lighting, masterpiece`,
                image_size: "square_hd",
                num_inference_steps: 4, // Schnell model için hızlı adım sayısı
                sync_mode: true
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.detail || "Wavespeed API Hatası");
        }

        const data = await response.json();
        // Servis sağlayıcısına göre data.images[0].url veya data.image.url olabilir
        return data.images ? data.images[0].url : data.image_url; 
    } catch (error) {
        console.error("Wavespeed Görsel Motoru Hatası:", error);
        return null;
    }
}

/**
 * Sohbet ve Görsel Üretim Ana Endpoint'i
 */
app.post('/api/chat', async (req, res) => {
    const { messages } = req.body;

    if (!messages || messages.length === 0) {
        return res.status(400).json({ error: "İşlenecek mesaj bulunamadı." });
    }

    const lastUserMsg = messages[messages.length - 1].content;
    const msgLower = lastUserMsg.toLowerCase();

    try {
        // 1. ADIM: Görsel İsteği Kontrolü
        if (msgLower.match(/resim|görsel|çiz|oluştur/)) {
            const imageUrl = await generateWavespeedImage(lastUserMsg);

            if (imageUrl) {
                return res.json({
                    response: "Archarcx V4.0 Wavespeed motoruyla görselini hazırladı:",
                    image: imageUrl,
                    type: "image"
                });
            } else {
                return res.json({ 
                    response: "Görsel motoruna şu an ulaşılamıyor. Lütfen API anahtarını kontrol et veya daha sonra tekrar dene.", 
                    type: "text" 
                });
            }
        }

        // 2. ADIM: Normal Sohbet (Mistral)
        const response = await client.chat.complete({
            model: "mistral-large-latest",
            messages: [
                {
                    role: "system",
                    content: `Sen Archarcx v4.0 asistanısın. Teknik, hızlı ve çözüm odaklısın. Yapımcın Enes Köseoğlu adlı bir kişi, MTT MTAL'de çalışmalarını sürdürüyor,
                    Önemli Kurallar:
                    1. Eğer verdiğin yanıt uzunsa veya teknik bir bilgi içeriyorsa, yanıtın en sonuna mutlaka '---SOURCES--- [Konu 1, Konu 2]' formatında 1-2 anahtar kelime ekle.
                    2. Dosya içerikleri sana gönderildiğinde onları dikkatle analiz et.`
                },
                ...messages
            ],
            temperature: 0.7
        });

        let botResponse = response.choices[0].message.content;

        // 3. ADIM: Kaynakları (Sources) Tespit Et ve Butonlara Dönüştür
        if (botResponse.includes("---SOURCES---")) {
            const parts = botResponse.split("---SOURCES---");
            const mainText = parts[0].trim();
            const rawKeywords = parts[1] ? parts[1].replace(/[\[\]]/g, "").trim() : "";

            if (rawKeywords) {
                const keywords = rawKeywords.split(",").map(k => k.trim()).filter(k => k);
                
                let resourceHtml = `\n\n<div class="mt-4 p-3 bg-white/5 rounded-lg border border-white/10 shadow-xl">
                    <p class="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-3">Archarcx Kaynak Önerileri</p>
                    <div class="flex flex-wrap gap-2">`;

                keywords.forEach(query => {
                    const encoded = encodeURIComponent(query);
                    resourceHtml += `
                    <a href="https://www.youtube.com/results?search_query=${encoded}" target="_blank" class="flex items-center gap-2 px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs rounded-full border border-red-500/20 transition-all no-underline">
                        <span class="opacity-70">📺</span> ${query}
                    </a>
                    <a href="https://www.google.com/search?q=${encoded}" target="_blank" class="flex items-center gap-2 px-3 py-1.5 bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 text-xs rounded-full border border-blue-500/20 transition-all no-underline">
                        <span class="opacity-70">🔍</span> Ara
                    </a>`;
                });

                resourceHtml += `</div></div>`;
                botResponse = mainText + resourceHtml;
            }
        }

        res.json({
            response: botResponse,
            type: "text"
        });

    } catch (error) {
        console.error("Archarcx Sistem Hatası:", error);
        res.status(500).json({
            error: "İşlem sırasında bir hata oluştu.",
            detail: error.message
        });
    }
});

// Sunucu Başlatma
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log("========================================");
    console.log("   ARCHARCX V4.0 [WAVESPEED ACTIVE]   ");
    console.log(`   Adres: http://localhost:${PORT}      `);
    console.log("========================================");
});
