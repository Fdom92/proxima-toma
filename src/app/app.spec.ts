import { TestBed } from '@angular/core/testing';
import { App } from './app';

it('muestra el nombre de la app', () => {
  const f = TestBed.createComponent(App);
  f.detectChanges();
  expect(f.nativeElement.querySelector('h1').textContent).toBe('Próxima toma');
});

it('los tests corren con la hora de Madrid', () => {
  expect(new Date(2027, 0, 1).getTimezoneOffset()).toBe(-60);
  expect(new Date(2027, 6, 1).getTimezoneOffset()).toBe(-120);
});
