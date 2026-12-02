
import { getColorLevel } from '../../src/utils/date-utils';

describe('히트맵 색상 레벨 계산 (getColorLevel)', () => {
    it('0시간은 0 레벨 (기본값)이어야 한다', () => {
        expect(getColorLevel(0)).toBe(0);
    });

    it('0시간 초과 2시간 이하는 1 레벨 (가장 옅은 파란색)이어야 한다', () => {
        expect(getColorLevel(0.1)).toBe(1);
        expect(getColorLevel(1)).toBe(1);
        expect(getColorLevel(2)).toBe(1);
    });

    it('2시간 초과 4시간 이하는 2 레벨이어야 한다', () => {
        expect(getColorLevel(2.1)).toBe(2);
        expect(getColorLevel(3)).toBe(2);
        expect(getColorLevel(4)).toBe(2);
    });

    it('4시간 초과 6시간 이하는 3 레벨이어야 한다', () => {
        expect(getColorLevel(4.1)).toBe(3);
        expect(getColorLevel(5)).toBe(3);
        expect(getColorLevel(6)).toBe(3);
    });

    it('6시간 초과 8시간 이하는 4 레벨이어야 한다', () => {
        expect(getColorLevel(6.1)).toBe(4);
        expect(getColorLevel(7)).toBe(4);
        expect(getColorLevel(8)).toBe(4);
    });

    it('8시간 초과는 5 레벨 (가장 짙은 파란색)이어야 한다', () => {
        expect(getColorLevel(8.1)).toBe(5);
        expect(getColorLevel(10)).toBe(5);
        expect(getColorLevel(24)).toBe(5);
    });
});
