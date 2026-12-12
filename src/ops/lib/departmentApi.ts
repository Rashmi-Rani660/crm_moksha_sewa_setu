import { api } from "./api";
import { Department } from "./types";

export interface DepartmentInput {
  name: string;
  description?: string;
  hodName?: string;
  status?: "Active" | "Inactive";
}

export const departmentApi = {
  list: () => api.get<Department[]>("/departments"),
  getById: (id: string) => api.get<Department>(`/departments/${id}`),
  create: (input: DepartmentInput) => api.post<Department>("/departments/create", input),
  update: (id: string, input: DepartmentInput) => api.put<Department>(`/departments/update/${id}`, input),
  delete: (id: string) => api.delete<{ message: string }>(`/departments/delete/${id}`),
};
