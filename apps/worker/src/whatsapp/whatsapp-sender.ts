export interface SendResult {
  success: boolean;
  error?: string;
}

export interface WhatsappSender {
  send(phone: string, message: string): Promise<SendResult>;
}
