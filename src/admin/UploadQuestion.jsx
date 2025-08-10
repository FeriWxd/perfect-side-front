import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import "../style/UploadQuestion.css";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000",
  timeout: 20000,
});

// Geometri bölümü başlıkları (tam eşleşme)
const GEOMETRY_SECTION_NAMES = new Set([
  "Həndəsənin əsas anlayışları",
  "Üçbucaqlar",
  "Çoxbucaqlılar. Dördbucaqlılar",
  "Çevrə və dairə",
]);

function UploadQuestion({ fetchQuestions }) {
  // Kaskad
  const [sections, setSections] = useState([]);
  const [topics, setTopics] = useState([]);
  const [blocks, setBlocks] = useState([]);

  const [sectionId, setSectionId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [blockId, setBlockId] = useState("");

  // YENİ: Kategori seçimi (hem filtre hem de soru kaydındaki category alanı)
  const [category, setCategory] = useState("sayisal"); // "sayisal" | "geometri"

  // YENİ: sadece numara ile blok oluşturma
  const [newBlockNumber, setNewBlockNumber] = useState("");

  // Sual alanları
  const [questionType, setQuestionType] = useState("test");
  const [difficulty, setDifficulty] = useState("kolay");
  const [group, setGroup] = useState("örnek");
  const [questionImage, setQuestionImage] = useState(null);
  const [answerImages, setAnswerImages] = useState({
    A: null, B: null, C: null, D: null, E: null,
  });
  const [correctAnswer, setCorrectAnswer] = useState("A");
  const [numericAnswer, setNumericAnswer] = useState("");

  const [blockSummary, setBlockSummary] = useState({ hasOrnek: false, hasOdev: false });

  // -------- Helpers --------
  const isGeometrySection = (name = "") => GEOMETRY_SECTION_NAMES.has(name.trim());
  const isSayisalSection  = (name = "") => !isGeometrySection(name);

  const filteredSections = useMemo(() => {
    if (!sections.length) return [];
    return sections
      .filter(s => (category === "geometri" ? isGeometrySection(s.name) : isSayisalSection(s.name)))
      .sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9));
  }, [sections, category]);

  const blockLabel = (b) => Number.isInteger(b.blockNumber) ? `Blok ${b.blockNumber}` : "Blok";

  const handleImageChange = (e, key) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (key) setAnswerImages(prev => ({ ...prev, [key]: file }));
    else setQuestionImage(file);
  };

  // -------- Loaders --------
  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/api/sections");
        setSections(data || []);
      } catch (e) {
        console.error("Sections load error:", e);
      }
    })();
  }, []);

  // kategori değişince tüm zinciri sıfırla
  useEffect(() => {
    setSectionId("");
    setTopicId("");
    setBlockId("");
    setTopics([]);
    setBlocks([]);
    setBlockSummary({ hasOrnek:false, hasOdev:false });
  }, [category]);

  // Bölüm→Konu
  useEffect(() => {
    setTopics([]); setTopicId("");
    setBlocks([]); setBlockId("");
    setBlockSummary({ hasOrnek:false, hasOdev:false });

    if (!sectionId) return;
    (async () => {
      try {
        const { data } = await api.get(`/api/sections/${sectionId}/topics`);
        const sorted = (data || []).slice().sort((a,b) => (a.order ?? 1e9) - (b.order ?? 1e9));
        setTopics(sorted);
      } catch (e) {
        console.error("Topics load error:", e);
      }
    })();
  }, [sectionId]);

  // Konu→Blok
  useEffect(() => {
    setBlocks([]); setBlockId("");
    setBlockSummary({ hasOrnek:false, hasOdev:false });
    setNewBlockNumber("");

    if (!topicId) return;
    loadBlocks(topicId);
  }, [topicId]);

  async function loadBlocks(tid) {
    try {
      const { data } = await api.get(`/api/topics/${tid}/blocks`);
      const sorted = (data || []).slice().sort((a,b) => {
        const an = a.blockNumber ?? Number.POSITIVE_INFINITY;
        const bn = b.blockNumber ?? Number.POSITIVE_INFINITY;
        return an - bn;
      });
      setBlocks(sorted);
    } catch (e) {
      console.error("Blocks load error:", e);
    }
  }

  // Blok xülasə
  useEffect(() => {
    setBlockSummary({ hasOrnek:false, hasOdev:false });
    if (!blockId) return;
    (async () => {
      try {
        const { data } = await api.get(`/api/blocks/${blockId}/summary`);
        setBlockSummary({ hasOrnek: !!data?.hasOrnek, hasOdev: !!data?.hasOdev });
      } catch {}
    })();
  }, [blockId]);

  const groupWarning = useMemo(() => {
    if (!blockId) return "";
    if (blockSummary.hasOrnek && blockSummary.hasOdev)
      return "Bu blok artıq 2 sualla doludur (örnek + ev ödevi).";
    if (group === "örnek" && blockSummary.hasOrnek)
      return "Bu blokda artıq 'örnek' sualı var.";
    if (group === "ev ödevi" && blockSummary.hasOdev)
      return "Bu blokda artıq 'ev ödevi' sualı var.";
    return "";
  }, [blockId, group, blockSummary]);

  // -------- Actions --------
  const handleCreateBlock = async () => {
    if (!topicId) return alert("Əvvəl Konu seçin.");
    const numVal = newBlockNumber ? parseInt(newBlockNumber, 10) : NaN;
    if (!Number.isInteger(numVal) || numVal < 1) {
      return alert("Düzgün bir blok nömrəsi yazın (ən az 1).");
    }
    try {
      const { data } = await api.post("/api/blocks/create-by-topic", {
        topicId,
        blockNumber: numVal,
      });
      await loadBlocks(topicId);
      setBlockId(data._id);
      setNewBlockNumber("");
    } catch (e) {
      const msg = e?.response?.status === 409
        ? "Bu mövzuda bu nömrəli blok artıq var."
        : (e?.response?.data?.message || "Blok yaratmaq mümkün olmadı");
      alert("Xəta: " + msg);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!sectionId || !topicId || !blockId) {
      return alert("Zəhmət olmasa Bölüm → Konu → Blok seçin.");
    }
    if (groupWarning) {
      const ok = confirm(groupWarning + "\nYenə də davam etmək?");
      if (!ok) return;
    }

    const formData = new FormData();
    formData.append("blockId", blockId);
    formData.append("questionType", questionType);
    formData.append("difficulty", difficulty);
    formData.append("category", category); // sayisal / geometri
    formData.append("group", group);
    formData.append("correctAnswer", correctAnswer);
    formData.append("numericAnswer", numericAnswer);

    if (questionImage) formData.append("questionImage", questionImage);
    if (questionType === "test") {
      ["A","B","C","D","E"].forEach(k => {
        if (answerImages[k]) formData.append(`answerImage_${k}`, answerImages[k]);
      });
    }

    try {
      const res = await api.post("/api/questions/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      console.log("✅ Uğurla göndərildi:", res.data);
      alert("Sual uğurla əlavə edildi!");
      typeof fetchQuestions === "function" && fetchQuestions();

      // formu təmizlə
      setQuestionImage(null);
      setAnswerImages({A:null,B:null,C:null,D:null,E:null});
      setCorrectAnswer("A");
      setNumericAnswer("");
      setGroup("örnek");
    } catch (err) {
      console.error("❌ Upload error:", err);
      const msg = err?.response?.data?.message || "Sual yüklənərkən xəta baş verdi.";
      alert("Xəta: " + msg);
    }
  };

  return (
    <div className="upload-wrapper compact">
      <h2>Sual Əlavə Et</h2>

      {/* Kategori switch (ilk seçim) */}
      <div className="category-switch">
        <button
          type="button"
          className={`chip ${category === "sayisal" ? "active" : ""}`}
          onClick={() => setCategory("sayisal")}
        >
          Sayısal
        </button>
        <button
          type="button"
          className={`chip ${category === "geometri" ? "active" : ""}`}
          onClick={() => setCategory("geometri")}
        >
          Geometri
        </button>
      </div>

      <form className="upload-form grid" onSubmit={handleSubmit}>
        {/* Kaskad alanları (solda kompakt) */}
        <div className="left-col">
          <label className="inline">
            <span>Bölüm</span>
            <select
              value={sectionId}
              onChange={(e)=>setSectionId(e.target.value)}
              required
            >
              <option value="">Seçin</option>
              {filteredSections.map(s => (
                <option key={s._id} value={s._id}>
                  {s.order ? `Bölüm ${s.order} – ` : ""}{s.name}
                </option>
              ))}
            </select>
          </label>

          <label className="inline">
            <span>Konu</span>
            <select
              value={topicId}
              onChange={(e)=>setTopicId(e.target.value)}
              required
              disabled={!sectionId}
            >
              <option value="">{sectionId ? "Seçin" : "Əvvəl bölüm seçin"}</option>
              {topics.map(t => (
                <option key={t._id} value={t._id}>{t.name}</option>
              ))}
            </select>
          </label>

          <label className="inline">
            <span>Blok</span>
            <select
              value={blockId}
              onChange={(e)=>setBlockId(e.target.value)}
              required
              disabled={!topicId}
            >
              <option value="">{topicId ? "Seçin" : "Əvvəl konu seçin"}</option>
              {blocks.map(b => (
                <option key={b._id} value={b._id}>{blockLabel(b)}</option>
              ))}
            </select>
          </label>

          {/* Blok özet chip'leri */}
          {blockId && (
            <div className="block-summary">
              <span className={`pill ${blockSummary.hasOrnek ? "ok" : ""}`}>Örnek {blockSummary.hasOrnek ? "var" : "yok"}</span>
              <span className={`pill ${blockSummary.hasOdev ? "ok" : ""}`}>Ev Ödevi {blockSummary.hasOdev ? "var" : "yok"}</span>
            </div>
          )}

          {/* Yalnız numara ile yeni blok */}
          {topicId && (
            <div className="new-block">
              <div className="hint">Yeni blok yarat (yalnız nömrə):</div>
              <div className="row">
                <input
                  type="number"
                  placeholder="Blok №"
                  value={newBlockNumber}
                  onChange={(e)=>setNewBlockNumber(e.target.value)}
                  min={1}
                />
                <button type="button" onClick={handleCreateBlock}>+ Əlavə et</button>
              </div>
            </div>
          )}

          {/* Uyarı */}
          {groupWarning && <div className="warning">{groupWarning}</div>}
        </div>

        {/* Soru detayları (sağda) */}
        <div className="right-col">
          <div className="row2">
            <label className="inline">
              <span>Tip</span>
              <select value={questionType} onChange={(e)=>setQuestionType(e.target.value)}>
                <option value="test">Test</option>
                <option value="open">Açıq Uçlu</option>
              </select>
            </label>

            <label className="inline">
              <span>Çətinlik</span>
              <select value={difficulty} onChange={(e)=>setDifficulty(e.target.value)}>
                <option value="kolay">Kolay</option>
                <option value="orta">Orta</option>
                <option value="çətin">Çətin</option>
              </select>
            </label>

            <label className="inline">
              <span>Qrup</span>
              <select value={group} onChange={(e)=>setGroup(e.target.value)}>
                <option value="örnek">Örnek</option>
                <option value="ev ödevi">Ev Ödevi</option>
              </select>
            </label>
          </div>

          <label className="stack">
            <span>Sual şəkli</span>
            <input type="file" accept="image/*" onChange={(e)=>handleImageChange(e)} required />
          </label>

          {questionType === "test" && (
            <>
              <div className="answer-upload compact-grid">
                {["A","B","C","D","E"].map((k)=>(
                  <label key={k} className="stack">
                    <span>Variant {k}</span>
                    <input type="file" accept="image/*" onChange={(e)=>handleImageChange(e,k)} required />
                  </label>
                ))}
              </div>
              <label className="inline">
                <span>Doğru Cavab</span>
                <select value={correctAnswer} onChange={(e)=>setCorrectAnswer(e.target.value)}>
                  {["A","B","C","D","E"].map(opt=> <option key={opt} value={opt}>{opt}</option>)}
                </select>
              </label>
            </>
          )}

          {questionType === "open" && (
            <label className="inline">
              <span>Dəqiq Cavab</span>
              <input type="number" step="0.01" value={numericAnswer} onChange={(e)=>setNumericAnswer(e.target.value)} required />
            </label>
          )}

          <button className="submit" type="submit" disabled={!blockId}>Yüklə</button>
        </div>
      </form>
    </div>
  );
}

export default UploadQuestion;
