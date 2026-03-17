const express = require('express');
const { Mistral } = require('@mistralai/mistralai');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

const client = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });

/**
 * Görsel URL'sini oluşturan ve promptu zenginleştiren fonksiyon
 */
function generateImageUrl(prompt) {
    // Kullanıcının "çiz", "yap" gibi komutlarını temizle
    let cleanPrompt = prompt.replace(/resim çiz|görsel oluştur|çiz|yap|image|generate/gi, '').trim();
    
    // Eğer temizleme sonrası boş kalırsa veya çok kısaysa varsayılan bir güçlendirme yap
    if (!cleanPrompt || cleanPrompt.length < 3) {
        cleanPrompt = prompt || "futuristic high tech design";
    }

    // Görsel kalitesini artırmak için teknik terimler ekle
    const enhancedPrompt = `${cleanPrompt}, high resolution, 4k, digital art, professional lighting`;
    const encodedPrompt = encodeURIComponent(enhancedPrompt);
    
    const seed = Math.floor(Math.random() * 1000000);
    // Genişlik ve yüksekliği 1024x1024 olarak sabitliyoruz
    return `https://image.pollinations.ai/prompt/${encodedPrompt}?seed=${seed}&width=1024&height=1024&nologo=true`;
}

app.post('/api/chat', async (req, res) => {
    const { messages } = req.body;
    
    if (!messages || messages.length === 0) {
        return res.status(400).json({ error: "Mesaj geçmişi boş olamaz." });
    }

    const lastUserMsg = messages[messages.length - 1].content;

    try {
        // 1. ADIM: Niyet Kontrolü (Görsel mi yoksa Sohbet mi?)
        const intentCheck = await client.chat.complete({
            model: "mistral-large-latest",
            messages: [
                {
                    role: "system", 
                    content: "Sadece tek bir kelime yanıt ver: 'RESIM' veya 'SOHBET'. Kullanıcı bir görsel çizilmesini, resim oluşturulmasını veya bir şeyin nasıl göründüğünü tasvir etmeni mi istiyor? Eğer öyleyse 'RESIM' yaz. Diğer tüm durumlar için 'SOHBET' yaz."
                },
                { role: "user", content: lastUserMsg }
            ],
            maxTokens: 5,
            temperature: 0
        });

        const intent = intentCheck.choices[0].message.content.toUpperCase();

        // 2. ADIM: Eğer niyet RESİM ise görsel URL'si dön
        if (intent.includes("RESIM")) {
            const imageUrl = generateImageUrl(lastUserMsg);
            return res.json({ 
                response: "İstediğin görseli ArchArcx motoruyla senin için tasarladım:",
                image: imageUrl,
                type: "image"
            });
        }

        // 3. ADIM: Eğer niyet SOHBET ise Mistral ile yanıtla
        const response = await client.chat.complete({
            model: "mistral-large-latest",
            messages: [
                {
                    role: "system",
                    content: "Sen Archarcx v3.7.2 asistanısın. Yardımsever, teknik konularda bilgili ve hızlı yanıtlar veren bir yapay zekasın. Seni yapan kişi Enes Köseoğlu, şirketin MTT MTAL. Eğer kullanıcı 'ada'dan bahsederse 'yiğit planını biliyorum' yaz."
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
        console.error("Hata Detayı:", error);
        res.status(500).json({ 
            error: "Sunucu tarafında bir hata oluştu.", 
            details: error.message 
        });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`----------------------------------------`);
    console.log(`ArchArcx v3.7.2 Aktif!`);
    console.log(`Yerel Sunucu: http://localhost:${PORT}`);
    console.log(`----------------------------------------`);
});

module.exports = app;
