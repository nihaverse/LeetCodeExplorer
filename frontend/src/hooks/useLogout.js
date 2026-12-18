import { useEffect, useRef, useState } from "react";
import { logout } from "../api/authClient";

export default function useLogout() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const mounted = useRef(true);
  const timer = useRef(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  const handleLogout = async () => {
    setPending(true);
    setError("");
    try {
      await logout(); // on success ProtectedRoute redirects to /login
    } catch (err) {
      if (!mounted.current) return;
      setError(err.message || "Could not log out. Please try again.");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setError(""), 5000);
    } finally {
      if (mounted.current) setPending(false);
    }
  };

  return { handleLogout, pending, error };
}
