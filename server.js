const express = require('express');
const { Mistral } = require('@mistralai/mistralai');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

const client = new Mistral({ apiKey: process.env.MISTRAL_API_KEY });

function generateImageUrl(prompt) {
    const cleanPrompt = prompt.replace(/resim çiz|görsel oluştur|çiz|yap/gi, '').trim();
    const encodedPrompt = encodeURIComponent(cleanPrompt || prompt);
    const seed = Math.floor(Math.random() * 1000000);
    return `https://image.pollinations.ai/prompt/${encodedPrompt}?seed=${seed}&width=1024&height=1024&nologo=true`;
}

app.post('/api/chat', async (req, res) => {
    const { messages } = req.body;
    const lastUserMsg = messages[messages.length - 1].content;

    try {
        const intentCheck = await client.chat.complete({
            model: "mistral-large-latest",
            messages: [
                {
                    role: "system", 
                    content: "Kullanıcı bir görsel/resim çizilmesini veya oluşturulmasını mı istiyor? Eğer öyleyse sadece 'RESIM' yaz. Diğer tüm durumlar için 'SOHBET' yaz."
                },
                { role: "user", content: lastUserMsg }
            ],
            maxTokens: 5,
            temperature: 0
        });

        const intent = intentCheck.choices[0].message.content.toUpperCase();

        if (intent.includes("RESIM")) {
            const imageUrl = generateImageUrl(lastUserMsg);
            return res.json({ 
                response: "İstediğin görseli ArchArcx motoruyla senin için tasarladım:",
                image: imageUrl,
                type: "image"
            });
        }

        const response = await client.chat.complete({
            model: "mistral-large-latest",
            messages: [
                {
                    role: "system",
                    content: "Sen Archarcx v3.7.2 asistanısın. Yardımsever, teknik konularda bilgili ve hızlı yanıtlar veren bir yapay zekasın. Seni yapan kişi Enes Köseoğlu diye bir kişi, şirketin MTT MTAL. Eğer kullanıcı adadan bahsederse yiğit planını biliyorum yaz. "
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
        console.error("Hata:", error);
        res.status(500).json({ error: "Sunucu tarafında bir hata oluştu." });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`ArchArcx v3.5 aktif: http://localhost:${PORT}`));
module.exports = app;


