"use client";

import { useState } from "react";
import { useAppUi } from "@/components/providers/AppUiProvider";
import { ActionButton } from "@/components/ui/ActionButton";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { changePassword } from "@/lib/authApi";

interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
  onChanged?: (revokedOthers: number) => void;
}

/**
 * Shared "Change My Password" modal (CIT-16 / PW-02):
 * - Embedded in Citizen Profile Security AND all 3 Admin role settings.
 * - Never trims passwords; clears all password fields immediately on close/success.
 * - Online-only guard before calling FastAPI.
 */
export function ChangePasswordModal({
  open,
  onClose,
  onChanged,
}: ChangePasswordModalProps) {
  const { isOnline, showToast } = useAppUi();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [revokeOthers, setRevokeOthers] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const resetFields = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError(null);
  };

  const handleClose = () => {
    resetFields();
    onClose();
  };

  const handleSubmit = async () => {
    setError(null);
    if (!isOnline) {
      const msg = "You are offline. Connect to the internet to change your password.";
      setError(msg);
      throw new Error(msg);
    }
    if (!currentPassword || !newPassword || !confirmPassword) {
      const msg = "Please fill in all password fields.";
      setError(msg);
      throw new Error(msg);
    }
    if (newPassword !== confirmPassword) {
      const msg = "New password and confirm password do not match.";
      setError(msg);
      throw new Error(msg);
    }

    try {
      const res = await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
        revoke_other_sessions: revokeOthers,
      });
      const revoked = res.data?.revoked_other_sessions ?? 0;
      resetFields();
      showToast("success", "Password updated successfully.");
      onChanged?.(revoked);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not update password.";
      setError(msg);
      throw err;
    }
  };

  return (
    <ModalPortal open={open} title="Change My Password" onClose={handleClose}>
      <div className="space-y-4">
        <p className="text-xs leading-relaxed" style={{ color: "var(--jm-text-muted)" }}>
          Use at least 8 characters with uppercase, lowercase, and a number. Leading or trailing
          spaces are preserved exactly as typed.
        </p>

        <PasswordInput
          label="Current Password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
        <PasswordInput
          label="New Password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
        <PasswordInput
          label="Confirm New Password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />

        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={revokeOthers}
            onChange={(e) => setRevokeOthers(e.target.checked)}
            className="h-4 w-4 rounded"
          />
          <span>Sign out my other active devices</span>
        </label>

        {error && (
          <p role="alert" className="text-xs font-semibold" style={{ color: "var(--jm-status-danger)" }}>
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <ActionButton variant="outline" onClick={handleClose}>
            Cancel
          </ActionButton>
          <ActionButton onAction={handleSubmit}>Update Password</ActionButton>
        </div>
      </div>
    </ModalPortal>
  );
}
