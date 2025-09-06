export interface Tache {
  id: number;
  title: string;
  categorie?: string;
  assignedTo?: string;
  status: string; // ou enum Statut si tu veux
  deadline?: string;
  priorityScore?: number;
}
export enum Statut {
  TODO = "todo",
  IN_PROGRESS = "in_progress",
  DONE = "done",
}
