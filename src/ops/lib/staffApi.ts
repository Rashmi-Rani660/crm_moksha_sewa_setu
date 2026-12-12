import { api } from "./api";
import { StaffMember, StaffStatus } from "./types";

export interface InviteStaffInput {
  title?: string;
  name: string;
  username?: string;
  email: string;
  phone: string;
  employeeId: string;
  roleId: string;
  avatarUrl?: string;
  signatureUrl?: string;
  department?: string;
  designation?: string;
  hodName?: string;
  hodMobile?: string;
  hodEmail?: string;
  hodDesignation?: string;
  hodImage?: string;
  reportingToName?: string;
  reportingToMobile?: string;
  reportingToEmail?: string;
  reportingToDesignation?: string;
  reportingToImage?: string;
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
}

export interface InviteStaffResult {
  user: StaffMember;
  temporaryPassword: string;
}

export const staffApi = {
  list: () => api.get<StaffMember[]>("/users/admin/staff"),
  invite: (input: InviteStaffInput) => api.post<InviteStaffResult>("/users/admin/staff", input),
  update: (id: string, input: InviteStaffInput) => api.patch<StaffMember>(`/users/admin/staff/${id}`, input),
  updateStatus: (id: string, status: StaffStatus) => api.patch<StaffMember>(`/users/admin/staff/${id}/status`, { status }),
  updateRole: (id: string, roleId: string) => api.patch<StaffMember>(`/users/admin/staff/${id}/role`, { roleId }),
  /** Takes away the account's 2FA skip: it must set up two-factor from its next request (one way only) */
  requireTwoFactor: (id: string) => api.patch<StaffMember>(`/users/admin/staff/${id}/require-2fa`, {}),

  // OTP Verification
  sendEmailOtp: (email: string, name?: string) =>
    api.post<{ message: string; otp?: string; data?: { otp?: string } }>("/verify/send-email-otp", { email, name }),
  verifyEmailOtp: (email: string, otp: string) =>
    api.post<{ message: string; data?: any }>("/verify/verify-email-otp", { email, otp }),
  sendPhoneOtp: (phone: string, name?: string) =>
    api.post<{ message: string; otp?: string; data?: { otp?: string } }>("/verify/send-phone-otp", { phone, name, profile: "STAFF_VERIFICATION" }),
  verifyPhoneOtp: (phone: string, otp: string) =>
    api.post<{ message: string; data?: any }>("/verify/verify-phone-otp", { phone, otp }),
};
