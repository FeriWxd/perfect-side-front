import React, { useEffect, useState } from "react";
import axios from "axios";
import "../style/StatusModal.css"; // Modal üçün stil varsa istifadə olunur

const StatusHistoryModal = ({ student, onClose }) => {
  const [history, setHistory] = useState([]);

  useEffect(() => {
    const fetchStatusHistory = async () => {
      try {
        const response = await axios.get(
          `http://localhost:5000/api/status/${student._id}`
        );
        setHistory(response.data);
      } catch (err) {
        console.error("Status tarixçəsi alına bilmədi ❌", err);
      }
    };

    fetchStatusHistory();
  }, [student]);

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <h3>
          Status Tarixçəsi – {student.firstName} {student.lastName}
        </h3>

        {history.length === 0 ? (
          <p>Bu şagird üçün status tapılmadı.</p>
        ) : (
          <ul>
            {history.map((entry) => (
              <li key={entry._id}>
                <strong>{entry.date}:</strong>
                <ul>
                  {entry.defteriDuzensiz && <li>📝 Dəftəri düzənsizdir</li>}
                  {entry.dersiDeftereYazmadi && <li>📕 Dərsi dəftərə yazmadı</li>}
                  {entry.gecikti && <li>⏰ Gecikdi</li>}
                  {entry.derseGelmedi && <li>🚫 Dərsə gəlmədi</li>}
                  {entry.basarili && <li>⭐ Dərsdə uğurlu oldu</li>} {/* ✅ BURASI */}
                </ul>
              </li>
            ))}
          </ul>
        )}

        <div className="modal-actions">
          <button onClick={onClose}>Bağla</button>
        </div>
      </div>
    </div>
  );
};

export default StatusHistoryModal;
