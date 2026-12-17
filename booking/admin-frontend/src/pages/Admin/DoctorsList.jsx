import axios from "axios";
import { useCallback, useContext, useEffect, useState } from "react";
import { FiUserPlus, FiUsers } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import DoctorCard from "../../components/manage/DoctorCard";
import DoctorEditDialog from "../../components/manage/DoctorEditDialog";
import { Button, ConfirmDialog, EmptyState, LoadingState, PageHeader } from "../../components/manage/ui";
import config from "../../config";
import { AdminContext } from "../../context/AdminContext";

const DoctorsList = () => {
  const { doctors, getAllDoctors, aToken } = useContext(AdminContext);
  const navigate = useNavigate();

  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // getAllDoctors is re-created on every context render, so depending on it would refetch in a loop.
  useEffect(() => {
    if (!aToken) return;
    Promise.resolve(getAllDoctors()).finally(() => setLoaded(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aToken]);

  const closeEdit = useCallback(() => setEditing(null), []);
  const handleSaved = () => {
    setEditing(null);
    getAllDoctors();
  };

  const cancelDelete = useCallback(() => setPendingDelete(null), []);
  const confirmDelete = async () => {
    if (!pendingDelete || !aToken) return;
    setIsDeleting(true);
    try {
      const res = await axios.delete(`${config.backendUrl}/api/admin/delete-doctor/${pendingDelete._id}`, {
        headers: { Authorization: `Bearer ${aToken}` },
      });
      if (res.data.success) {
        toast.success(res.data.message || "Doctor deleted successfully");
        getAllDoctors();
      } else {
        toast.error(res.data.message || "Could not delete the doctor");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete the doctor");
    } finally {
      setIsDeleting(false);
      setPendingDelete(null);
    }
  };

  const addButton = (
    <Button icon={FiUserPlus} onClick={() => navigate("/add-doctor")}>
      Add doctor
    </Button>
  );

  const count = doctors?.length ?? 0;

  return (
    <div className="max-w-7xl mx-auto md:p-2">
      <PageHeader
        title="Doctors"
        subtitle={loaded && count > 0 ? `${count} ${count === 1 ? "doctor" : "doctors"} on staff` : "Everyone patients can book with."}
        action={addButton}
      />

      {!loaded && count === 0 && <LoadingState label="Loading doctors..." />}

      {loaded && count === 0 && (
        <EmptyState
          icon={FiUsers}
          title="No doctors to show"
          message="Add a doctor so patients can book appointments. If you expected doctors here, reload the page."
          action={addButton}
        />
      )}

      {count > 0 && (
        <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6">
          {doctors.map(doctor => (
            <DoctorCard key={doctor._id} doctor={doctor} onEdit={setEditing} onDelete={setPendingDelete} />
          ))}
        </ul>
      )}

      {editing && <DoctorEditDialog doctor={editing} onClose={closeEdit} onSaved={handleSaved} />}

      <ConfirmDialog
        open={!!pendingDelete}
        title={`Delete ${pendingDelete?.name ?? "this doctor"}?`}
        message="Their profile and sign-in will be removed and patients will no longer be able to book with them. This can't be undone."
        confirmLabel="Delete doctor"
        busy={isDeleting}
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
      />
    </div>
  );
};

export default DoctorsList;
