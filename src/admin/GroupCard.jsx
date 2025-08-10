import { useEffect, useState } from "react";
import axios from "axios";
import StatusModal from "./StatusModal";
import StatusHistoryModal from "./StatusHistory";
import "../style/GroupCard.css";

// ---- Yardımcılar ----
// "Gün" 04:00'da değişsin: 00:00–03:59 arası hala "dün" sayılır
const todayKeyBaku4 = () => {
  const shifted = new Date(Date.now() - 4 * 60 * 60 * 1000); // 4 saat geri
  return shifted.toISOString().slice(0, 10); // YYYY-MM-DD
};

// Sayfayı bir sonraki 04:00'da otomatik yenile
const scheduleReloadAt4 = () => {
  const now = new Date();
  const next = new Date();
  next.setHours(4, 0, 0, 0); // bugün 04:00
  if (now >= next) next.setDate(next.getDate() + 1); // geçtiyse yarın 04:00
  const ms = next.getTime() - now.getTime();
  setTimeout(() => window.location.reload(), ms);
};

const GroupCard = ({ groupName }) => {
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [historyStudent, setHistoryStudent] = useState(null);
  const [todayStatusMap, setTodayStatusMap] = useState({});
  const [savingStar, setSavingStar] = useState({}); // { [studentId]: true/false }

  useEffect(() => {
    // sayfa açık kalsa bile her gün 04:00'da yenile
    scheduleReloadAt4();
  }, []);

  const fetchTodayStatuses = async (studentsList) => {
    const today = todayKeyBaku4();
    const token = localStorage.getItem("token");
    const statusMap = {};

    for (const student of studentsList) {
      try {
        const res = await axios.get(
          `http://localhost:5000/api/status/${student._id}`,
          {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          }
        );
        const todayStatus = (res.data || []).find((s) => s.date === today);
        statusMap[student._id] = todayStatus || null;
      } catch {
        statusMap[student._id] = null;
      }
    }

    setTodayStatusMap(statusMap);
  };

  const fetchStudents = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      console.log("Token yoxdur, giriş etməlisiniz");
      return;
    }

    try {
      const response = await axios.get("http://localhost:5000/api/users", {
        headers: { Authorization: `Bearer ${token}` },
      });

      const cleanGroupName = groupName.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();

      const filtered = (response.data || []).filter((student) => {
        if (student.role === "admin") return false;
        const cleanStudentGroup = (student.group || "")
          .replace(/[^a-zA-Z0-9]/g, "")
          .toLowerCase();
        return cleanStudentGroup === cleanGroupName;
      });

      setStudents(filtered);
      await fetchTodayStatuses(filtered);
    } catch (error) {
      console.log("İstifadəçilər alınmadı", error);
    }
  };

  useEffect(() => {
    fetchStudents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupName]);

  const getStatusEmoji = (status) => {
    if (!status) return "🟩";
    const { defteriDuzensiz, dersiDeftereYazmadi, gecikti, derseGelmedi } = status;
    if (derseGelmedi || defteriDuzensiz || dersiDeftereYazmadi) return "🟥";
    if (gecikti) return "🟨";
    return "🟩";
  };

  const getUnmarkedStudents = () => {
    return students.filter((student) => {
      const status = todayStatusMap[student._id];
      return (
        !status ||
        (!status.defteriDuzensiz &&
          !status.dersiDeftereYazmadi &&
          !status.gecikti &&
          !status.derseGelmedi &&
          !status.basarili)
      );
    });
  };

  // ⭐ Optimistic toggle (anında parlasın, sonra API; hata olursa geri al)
  const toggleBasariliStatus = async (studentId) => {
    if (savingStar[studentId]) return; // aynı anda çift tıklamayı engelle

    const token = localStorage.getItem("token");
    const today = todayKeyBaku4();
    const currentStatus = todayStatusMap[studentId];
    const newBasarili = !(currentStatus?.basarili || false);

    // 1) Optimistic UI
    setTodayStatusMap((prev) => {
      const next = { ...prev };
      const base = next[studentId] || { studentId, date: today, defteriDuzensiz: false, dersiDeftereYazmadi: false, gecikti: false, derseGelmedi: false, basarili: false };
      next[studentId] = { ...base, basarili: newBasarili };
      return next;
    });
    setSavingStar((s) => ({ ...s, [studentId]: true }));

    // 2) API
    try {
      await axios.post(
        "http://localhost:5000/api/status",
        {
          studentId,
          date: today, // 04:00 kuralına göre gün anahtarı
          defteriDuzensiz: currentStatus?.defteriDuzensiz || false,
          dersiDeftereYazmadi: currentStatus?.dersiDeftereYazmadi || false,
          gecikti: currentStatus?.gecikti || false,
          derseGelmedi: currentStatus?.derseGelmedi || false,
          basarili: newBasarili,
        },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );

      // İstersen aşağıyı kapatıp sadece optimistic bırakabilirsin.
      await fetchTodayStatuses(students);
    } catch (err) {
      // 3) Hata → geri al
      setTodayStatusMap((prev) => {
        const next = { ...prev };
        if (currentStatus) next[studentId] = currentStatus;
        else delete next[studentId];
        return next;
      });
      alert("Yıldız kaydedilemedi. Tekrar deneyin.");
    } finally {
      setSavingStar((s) => ({ ...s, [studentId]: false }));
    }
  };

  return (
    <div className="group-card">
      <h2>{groupName}</h2>

      <ul>
        {students.length === 0 && <li>Bu qrupda tələbə yoxdur.</li>}
        {students.map((student) => {
          const st = todayStatusMap[student._id];
          const active = !!st?.basarili;
          const saving = !!savingStar[student._id];
          return (
            <li key={student._id} className="student-line">
              <div className="left-tools">
                <span className="status-emoji">
                  {getStatusEmoji(st)}
                </span>

                <button
                  className="status-btn"
                  onClick={() => setSelectedStudent(student)}
                >
                  ✓
                </button>

                <button
                  className="history-btn"
                  onClick={() => setHistoryStudent(student)}
                >
                  🕘
                </button>

                <button
                  className={`star-button ${active ? "active" : ""} ${saving ? "saving" : ""}`}
                  onClick={() => toggleBasariliStatus(student._id)}
                  aria-pressed={active}
                  title={active ? "Başarılı (kaldırmak için tıkla)" : "Başarılı işaretle"}
                  disabled={saving}
                >
                  <span className="star-emoji" aria-hidden>⭐</span>
                </button>
              </div>

              <div className="student-name">
                {student.firstName} {student.lastName}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="unmarked-section">
        <h4>📌 Bugünkü statusu yazılmayanlar:</h4>
        <ul>
          {getUnmarkedStudents().length === 0 ? (
            <li>Hamı üçün status yazılıb ✅</li>
          ) : (
            getUnmarkedStudents().map((student) => (
              <li key={student._id}>
                {student.firstName} {student.lastName}
                <button
                  className="status-button"
                  onClick={() => setSelectedStudent(student)}
                >
                  Yaz
                </button>
              </li>
            ))
          )}
        </ul>
      </div>

      {selectedStudent && (
        <StatusModal
          student={selectedStudent}
          onClose={() => setSelectedStudent(null)}
          onStatusSaved={() => fetchTodayStatuses(students)}
        />
      )}

      {historyStudent && (
        <StatusHistoryModal
          student={historyStudent}
          onClose={() => setHistoryStudent(null)}
        />
      )}
    </div>
  );
};

export default GroupCard;
