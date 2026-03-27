export interface PeripheralRequest {
  id: string;
  userName: string;
  userEmail: string;
  userId: string;
  peripheralType: PeripheralType;
  quantity: number;
  description: string;
  requestReason: 'broken' | 'new_hire' | 'upgrade' | 'other';
  status: 'pending' | 'ordered' | 'delivered';
  createdAt: number;
  deliveryDate?: number;
  urgency: 'low' | 'medium' | 'high';
}

export type PeripheralType = 
  | 'Mouse' 
  | 'Teclado' 
  | 'Fone de Ouvido' 
  | 'Monitor' 
  | 'Webcam' 
  | 'Cabos' 
  | 'Adaptador' 
  | 'Bateria/Carregador' 
  | 'Suporte de Notebook' 
  | 'Cadeira Ergonômica' 
  | 'Mesa' 
  | 'Outro';
