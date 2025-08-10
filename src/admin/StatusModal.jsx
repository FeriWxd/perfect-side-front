import React, { useState, useEffect } from "react";
import axios from "axios";
import "../style/StatusModal.css";

const StatusModal = ({ student, onClose, onStatusSaved }) => {
  const [statuses, setStatuses] = useState({
    defteriDuzensiz: false,
    dersiDeftereYazmadi: false,
    gecikti: false,
    derseGelmedi: false,
    basarili: false, // ✅ Yeni sahə
  });

  const [existingStatuses, setExistingStatuses] = useState([]);
  const today = new Date().toISOString().split("T")[0];

  useEffect(() => {
    const fetchExistingStatuses = async () => {
      try {
        const res = await axios.get(`http://localhost:5000/api/status/${student._id}`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        });

        const todayStatuses = res.data.filter((s) => s.date === today);
        setExistingStatuses(todayStatuses);

        const combined = todayStatuses.reduce(
          (acc, curr) => ({
            defteriDuzensiz: acc.defteriDuzensiz || curr.defteriDuzensiz,
            dersiDeftereYazmadi: acc.dersiDeftereYazmadi || curr.dersiDeftereYazmadi,
            gecikti: acc.gecikti || curr.gecikti,
            derseGelmedi: acc.derseGelmedi || curr.derseGelmedi,
            basarili: acc.basarili || curr.basarili, // ✅
          }),
          {
            defteriDuzensiz: false,
            dersiDeftereYazmadi: false,
            gecikti: false,
            derseGelmedi: false,
            basarili: false,
          }
        );

        setStatuses(combined);
      } catch (err) {
        console.error("Tarixçə məlumatı alınmadı", err);
      }
    };

    fetchExistingStatuses();
  }, [student._id, today]);

  const handleChange = (e) => {
    const { name, checked } = e.target;
    setStatuses((prev) => ({
      ...prev,
      [name]: checked,
    }));
  };

  const handleSave = async () => {
    try {
      await axios.post(
        "http://localhost:5000/api/status",
        {
          studentId: student._id,
          date: today,
          ...statuses,
        },
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }
      );

      alert("Status uğurla qeyd edildi ✅");
      onClose();
      if (onStatusSaved) onStatusSaved();
    } catch (err) {
      console.error("Status qeyd edilə bilmədi ❌", err);
      alert("Xəta baş verdi, status qeyd olunmadı.");
    }
  };

  const renderHistory = () => {
    if (existingStatuses.length === 0) return <p>Bu gün üçün status yoxdur.</p>;

    const combined = existingStatuses.reduce(
      (acc, curr) => ({
        defteriDuzensiz: acc.defteriDuzensiz || curr.defteriDuzensiz,
        dersiDeftereYazmadi: acc.dersiDeftereYazmadi || curr.dersiDeftereYazmadi,
        gecikti: acc.gecikti || curr.gecikti,
        derseGelmedi: acc.derseGelmedi || curr.derseGelmedi,
        basarili: acc.basarili || curr.basarili,
      }),
      {
        defteriDuzensiz: false,
        dersiDeftereYazmadi: false,
        gecikti: false,
        derseGelmedi: false,
        basarili: false,
      }
    );

    return (
      <ul className="status-history-list">
        <li>
          <strong>{today}:</strong>
          {combined.defteriDuzensiz && " Dəftəri düzənsizdir |"}
          {combined.dersiDeftereYazmadi && " Dərsi dəftərə yazmadı |"}
          {combined.gecikti && " Gecikdi |"}
          {combined.derseGelmedi && " Dərsə gəlmədi |"}
          {combined.basarili && " ⭐ Dərsdə uğurlu oldu |"}
        </li>
      </ul>
    );
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <h3>
          {student.firstName} {student.lastName}
        </h3>

        <label>
          <input
            type="checkbox"
            name="defteriDuzensiz"
            checked={statuses.defteriDuzensiz}
            onChange={handleChange}
          />
          Dəftəri düzənsizdir
        </label>

        <label>
          <input
            type="checkbox"
            name="dersiDeftereYazmadi"
            checked={statuses.dersiDeftereYazmadi}
            onChange={handleChange}
          />
          Dərsi dəftərə yazmadı
        </label>

        <label>
          <input
            type="checkbox"
            name="gecikti"
            checked={statuses.gecikti}
            onChange={handleChange}
          />
          Gecikdi
        </label>

        <label>
          <input
            type="checkbox"
            name="derseGelmedi"
            checked={statuses.derseGelmedi}
            onChange={handleChange}
          />
          Dərsə gəlmədi
        </label>

        <label>
          <input
            type="checkbox"
            name="basarili"
            checked={statuses.basarili}
            onChange={handleChange}
          />
          ⭐ Dərsdə uğurlu oldu
        </label>

        <div className="modal-actions">
          <button onClick={handleSave}>Yadda saxla</button>
          <button onClick={onClose}>İmtina et</button>
        </div>

        <div className="modal-history">
          <h4>📅 Bugünkü statuslar</h4>
          {renderHistory()}
        </div>
      </div>
    </div>
  );
};

export default StatusModal;
