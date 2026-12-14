
import React, { useEffect, useState } from "react";
import { apiFetch } from "../api";

function HRProfile() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    const loadProfile = async () => {
      try {
        const response = await apiFetch("/api/auth/me");
        const data = await response.json();
        if (!response.ok) throw new Error(data?.error || "Unable to load profile.");
        if (isMounted) setProfile(data);
      } catch (loadError) {
        if (isMounted) setError(loadError.message || "Unable to load profile.");
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadProfile();
    return () => { isMounted = false; };
  }, []);

  if (loading) return <p role="status">Loading profile...</p>;
  if (error) return <p role="alert">{error}</p>;

  return (
    <div>
      <h2>HR Profile</h2>
      <p>Name: {profile?.displayName || profile?.username}</p>
      <p>Username: {profile?.username}</p>
      <p>Company: {profile?.organization}</p>
      <p>Role: HR</p>
    </div>
  );
}

export default HRProfile;
