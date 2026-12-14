import { api } from "./api";
import { Designation } from "./types";

export interface DesignationInput {
  name: string;
  department: string;
  reportTo?: string;
  status?: "Active" | "Inactive";
}

export const designationApi = {
  list: () => api.get<Designation[]>("/designations"),
  getById: (id: string) => api.get<Designation>(`/designations/${id}`),
  create: (input: DesignationInput) => api.post<Designation>("/designations/create", input),
  update: (id: string, input: DesignationInput) => api.put<Designation>(`/designations/update/${id}`, input),
  delete: (id: string) => api.delete<{ message: string }>(`/designations/delete/${id}`),
};
