import { provideServiceWorker } from '@angular/service-worker';
import 'fake-indexeddb/auto';
import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { Almacen } from './datos/almacen';

beforeEach(() => TestBed.configureTestingModule({ providers: [provideServiceWorker('', { enabled: false })] }));

it('si no se pueden leer los datos lo explica y deja reintentar', async () => {
  const abrir = vi.spyOn(TestBed.inject(Almacen), 'abrir').mockRejectedValue(new Error('privado'));
  const f = TestBed.createComponent(App);
  await vi.waitFor(() => {
    f.detectChanges();
    expect(f.nativeElement.querySelector('h1').textContent).toBe('No se pueden abrir tus datos');
  });
  abrir.mockRestore();
  f.nativeElement.querySelector('button').click();
  await vi.waitFor(() => {
    f.detectChanges();
    expect(f.nativeElement.querySelector('h1').textContent).toContain('Hoy, ');
  });
});

it('los tests corren con la hora de Madrid', () => {
  expect(new Date(2027, 0, 1).getTimezoneOffset()).toBe(-60);
  expect(new Date(2027, 6, 1).getTimezoneOffset()).toBe(-120);
});
