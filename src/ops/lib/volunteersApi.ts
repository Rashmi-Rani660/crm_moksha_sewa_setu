import { api } from "./api";
import { VolunteerSummary, VolunteerStatus, CaseVolunteerAssignment, AssignmentRole } from "./types";

export const volunteersApi = {
  list: (filters?: { status?: VolunteerStatus; city?: string }) => {
    const params = new URLSearchParams();
    if (filters?.status) params.set("status", filters.status);
    if (filters?.city) params.set("city", filters.city);
    const query = params.toString();
    return api.get<VolunteerSummary[]>(`/volunteers/admin${query ? `?${query}` : ""}`);
  },
  getById: (id: string) => api.get<VolunteerSummary>(`/volunteers/admin/${id}`),
  print: (id: string) => api.getHtml(`/volunteers/admin/${id}/print`),
  pdf: (id: string) => api.getBlob(`/volunteers/admin/${id}/pdf`),
  // Multipart, so the optional photograph / ID proof files travel with the form fields.
  create: (input: Record<string, unknown>) => {
    const form = new FormData();
    for (const [key, value] of Object.entries(input)) {
      if (value === undefined || value === null || value === "") continue;
      if (value instanceof Blob) form.append(key, value);
      else if (Array.isArray(value)) form.append(key, JSON.stringify(value));
      else form.append(key, String(value));
    }
    return api.postForm<VolunteerSummary>(`/volunteers/admin`, form, { timeoutMs: 60_000 });
  },
  updateStatus: (id: string, status: VolunteerStatus) =>
    api.patch<VolunteerSummary>(`/volunteers/admin/${id}/status`, { status }),
  updateOfficeUse: (id: string, input: { verified?: boolean; assignedRole?: string; assignedArea?: string; joiningDate?: string | null }) =>
    api.patch<VolunteerSummary>(`/volunteers/admin/${id}/office-use`, input),
  assignToCase: (caseId: string, volunteerId: string, role: AssignmentRole, note?: string) =>
    api.post<CaseVolunteerAssignment>(`/cases/admin/${caseId}/volunteers`, { volunteerId, role, note }),
  remove: (id: string) => api.delete<null>(`/volunteers/admin/${id}`),
};
