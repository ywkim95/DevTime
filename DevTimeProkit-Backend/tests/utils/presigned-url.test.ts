import { generatePresignedUrl } from '../../src/utils/presigned-url';

describe('Presigned URL Utils Unit Tests', () => {
  it('파일명이나 contentType이 없으면 에러를 발생시켜야 함', async () => {
    await expect(generatePresignedUrl({
      fileName: '',
      contentType: 'image/jpeg'
    })).rejects.toThrow('파일명과 contentType은 필수입니다.');

    await expect(generatePresignedUrl({
      fileName: 'test.jpg',
      contentType: ''
    })).rejects.toThrow('파일명과 contentType은 필수입니다.');
  });

  it('파일 이름에 공백이 있는 경우 key 값에 공백이 제거되거나 대체되어야 함', async () => {
    const result = await generatePresignedUrl({
      fileName: 'test image.jpg',
      contentType: 'image/jpeg'
    });

    expect(result.key).not.toContain(' ');
    expect(result.key).toMatch(/^uploads\/test-image-\d+-[a-f0-9]+\.jpg$/);
  });
});