import { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "../style/AdminPanel.css";

function AdminPanel() {
  const [users, setUsers] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/admin");
      return;
    }

    let payload;
    try {
      payload = JSON.parse(atob(token.split(".")[1]));
      if (payload.exp * 1000 < Date.now()) {
        alert("Sessiya bitib, zəhmət olmasa yenidən daxil ol");
        localStorage.removeItem("token");
        navigate("/admin");
        return;
      }
    } catch {
      alert("Token pozulub və ya etibarsızdır");
      localStorage.removeItem("token");
      navigate("/admin");
      return;
    }

    if (payload.role !== "admin") {
      alert("Bu səhifəyə yalnız admin daxil ola bilər");
      navigate("/admin");
      return;
    }

    const fetchUsers = async () => {
      try {
        const res = await axios.get("http://localhost:5000/api/users", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const onlyStudents = res.data.filter((user) => user.role !== "admin");
        setUsers(onlyStudents);
      } catch {
        alert("İstifadəçilər yüklənmədi");
      }
    };
    fetchUsers();
  }, [navigate]);

  const handleDelete = async (id) => {
    const token = localStorage.getItem("token");
    if (!window.confirm("Bu istifadəçini silmək istədiyinizə əminsiniz?")) return;

    try {
      await axios.delete(`http://localhost:5000/api/users/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setUsers((prev) => prev.filter((user) => user._id !== id));
    } catch {
      alert("Silinmə zamanı xəta baş verdi");
    }
  };

  const handleGroupChange = async (id, newGroup) => {
    const token = localStorage.getItem("token");
    try {
      await axios.put(
        `http://localhost:5000/api/users/${id}`,
        { group: newGroup },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setUsers((prev) =>
        prev.map((user) =>
          user._id === id ? { ...user, group: newGroup } : user
        )
      );
      alert("Qrup uğurla dəyişdirildi");
    } catch {
      alert("Qrup dəyişdirilə bilmədi");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  // Yalnız 9 və 11 ilə başlayan qrupları saxla
  const groups = {};
  users.forEach((u) => {
    if (u.group.startsWith("9") || u.group.startsWith("11")) {
      if (!groups[u.group]) groups[u.group] = [];
      groups[u.group].push(u);
    }
  });

  const sortedGroups = Object.keys(groups).sort();

  return (
    <div className="admin-panel">
      <div className="admin-header">
        <h2>👨‍💼 Admin Paneli</h2>
        <div className="admin-buttons">
          <button onClick={() => navigate("/admin-dashboard")} className="back-btn">
            ← Dashboarda Qayıt
          </button>
          <button onClick={handleLogout} className="logout-btn">
            Çıxış
          </button>
        </div>
      </div>

      <div className="groups-container">
        {sortedGroups.map((group) => (
          <div key={group} className="group-box">
            <h3>{group} Qrupu</h3>
            {groups[group].length === 0 ? (
              <p>Bu qrupda heç bir istifadəçi yoxdur.</p>
            ) : (
              groups[group].map((user) => (
                <div key={user._id} className="user-card">
                  <div>
                    <strong>
                      {user.firstName} {user.lastName}
                    </strong>
                    <p>@{user.username}</p>
                  </div>
                  <select
                    value={user.group}
                    onChange={(e) => handleGroupChange(user._id, e.target.value)}
                  >
                    {[
                      "9/A",
                      "9/B",
                      "9/C",
                      "11/A",
                      "11/B",
                      "11/C",
                    ].map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                  <button onClick={() => handleDelete(user._id)}>Sil</button>
                </div>
              ))
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default AdminPanel;
 