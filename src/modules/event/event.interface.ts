export interface Ievent {
  title: string;
  description: string;
  category: string;
  date: string;
  location: string;
  total_seats: number;
  available_seats?: number;
  price: number;
  organizer_id: number;
}

export interface IeventRecord extends Required<Ievent> {
  id: number;
  created_at: string;
  updated_at: string;
}