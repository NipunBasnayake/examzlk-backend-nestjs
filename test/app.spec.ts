import { AppController } from '../src/app.controller';
describe('AppController', () => { it('returns foundation metadata', () => { expect(new AppController().root()).toEqual({ name: 'EXAMZ.LK API', version: 'foundation' }); }); });
