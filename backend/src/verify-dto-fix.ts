import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateReportJobDto } from './report-job/dto/create-report-job.dto';

async function verifyDto() {
  const data = {
    jobId: 123,
    reportReason: 'Test reason',
    extraField: 'should be stripped'
  };

  const dtoInstance = plainToInstance(CreateReportJobDto, data);
  const errors = await validate(dtoInstance);

  console.log('DTO Instance:', dtoInstance);
  console.log('Validation Errors:', errors);
  
  if (errors.length === 0) {
    console.log('✅ Validation passed successfully!');
  } else {
    console.log('❌ Validation failed!');
  }

  // Simulate what ValidationPipe does with whitelist: true
  const whitelistedData: any = {};
  const allowedKeys = ['jobId', 'reportReason'];
  for (const key of allowedKeys) {
    if (dtoInstance.hasOwnProperty(key)) {
       whitelistedData[key] = (dtoInstance as any)[key];
    }
  }
  
  console.log('Whitelisted Data (simulated):', whitelistedData);
}

verifyDto().catch(console.error);
