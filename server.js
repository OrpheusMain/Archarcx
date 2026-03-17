const express = require('express');
const { Mistral } = require('@mistralai/mistralai');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

const client = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });

/**
 * Görsel URL'sini Flux modeliyle oluşturan fonksiyon
 */
function generateImageUrl(prompt) {
    // Komut kelimelerini temizle
    let cleanPrompt = prompt.replace(/resim çiz|görsel oluştur|çiz|yap|image|generate/gi, '').trim();
    
    if (!cleanPrompt || cleanPrompt.length < 2) {
        cleanPrompt = "cyberpunk digital art masterpiece";
    }

    // Flux modeli için parametreleri optimize et
    // model=flux: En yüksek kaliteyi sağlar
    // nologo=true: Pollinations filigranını kaldırır
    const enhancedPrompt = encodeURIComponent(`${cleanPrompt}, ultra detailed, 4k resolution`);
    const seed = Math.floor(Math.random() * 1000000);
    
    return `https://image.pollinations.ai/prompt/${enhancedPrompt}?seed=${seed}&width=1024&height=1024&nologo=true&model=flux`;
}

app.post('/api/chat', async (req, res) => {
    const { messages } = req.body;
    
    if (!messages || messages.length === 0) {
        return res.status(400).json({ error: "Mesaj yok." });
    }

    const lastUserMsg = messages[messages.length - 1].content;

    try {
        // 1. ADIM: Niyet Kontrolü
        const intentCheck = await client.chat.complete({
            model: "mistral-large-latest",
            messages: [
                {
                    role: "system", 
                    content: "Sadece tek bir kelime yanıt ver: 'RESIM' veya 'SOHBET'. Kullanıcı bir görsel oluşturulmasını mı istiyor?"
                },
                { role: "user", content: lastUserMsg }
            ],
            maxTokens: 5,
            temperature: 0
        });

        const intent = intentCheck.choices[0].message.content.toUpperCase();

        // 2. ADIM: Görsel Oluşturma (Flux Modeli)
        if (intent.includes("RESIM")) {
            const imageUrl = generateImageUrl(lastUserMsg);
            return res.json({ 
                response: "Archarcx Flux motoruyla istediğin görseli yüksek çözünürlükte hazırladım:",
                image: imageUrl,
                type: "image"
            });
        }

        // 3. ADIM: Normal Sohbet
        const response = await client.chat.complete({
            model: "mistral-large-latest",
            messages: [
                {
                    role: "system",
                    content: "Sen Archarcx v3.7.2 asistanısın. Enes Köseoğlu tarafından geliştirildin (MTT MTAL). Teknik, hızlı ve yardımseversin. Eğer kullanıcı 'ada'dan bahsederse 'yiğit planını biliyorum' yaz."
                },
                ...messages
            ],
            temperature: 0.7
        });

        res.json({ 
            response: response.choices[0].message.content,
            type: "text"
        });

    } catch (error) {
        console.error("Sistem Hatası:", error);
        res.status(500).json({ error: "Sunucu hatası oluştu.", detail: error.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`========================================`);
    console.log(`ArchArcx v3.7.2 [Flux Engine] Aktif!`);
    console.log(`Adres: http://localhost:${PORT}`);
    console.log(`========================================`);
});
