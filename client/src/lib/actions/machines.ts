import { fetchApi } from "@/lib/api";

export interface MachineAssignment {
  task_id: number;
  order_id: number;
  part_number: string | null;
  status: string;
  progress: number;
  estimated_springs_produced: number;
}

export interface MachineMaintenance {
  machine_id: number;
  name: string;
  type: string;
  status: string;
  last_maintenance_at: string | null;
  scheduled_maintenance_at: string | null;
  maintenance_threshold: number;
  maintenance_warning_threshold: number;
  usage_since_maintenance: number;
  remaining_capacity: number;
  utilization_percent: number;
  severity: "ok" | "warning" | "critical" | "inactive";
  action_needed: string;
  active_assignments: MachineAssignment[];
}

export interface MaintenanceRecordResponse {
  message: string;
  machine: MachineMaintenance;
}

export async function getMachineMaintenance(): Promise<MachineMaintenance[]> {
  return fetchApi<MachineMaintenance[]>("/machines/maintenance");
}

export async function recordMachineMaintenance(
  machineId: number
): Promise<MaintenanceRecordResponse> {
  return fetchApi<MaintenanceRecordResponse>(`/machines/${machineId}/maintenance`, {
    method: "POST",
  });
}