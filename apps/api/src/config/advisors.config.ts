import { registerAs } from '@nestjs/config';

export default registerAs('advisors', () => ({
  encryptionKey: process.env.ADVISOR_ENCRYPTION_KEY,
  documentPepper: process.env.ADVISOR_DOCUMENT_PEPPER,
  currentCampaign: process.env.CURRENT_CAMPAIGN,
}));
