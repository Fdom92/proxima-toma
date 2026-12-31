import { TestBed } from '@angular/core/testing';
import { SwUpdate } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { Instalacion, PtNotasApp } from './instalar';

it('avisa de una versión nueva y solo recarga si se pide', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const versionUpdates = new Subject<{ type: string }>();
  TestBed.configureTestingModule({
    providers: [{ provide: SwUpdate, useValue: { isEnabled: true, versionUpdates, unrecoverable: new Subject() } }],
  });
  const recargar = vi.spyOn(TestBed.inject(Instalacion), 'recargar').mockImplementation(() => undefined);
  const f = TestBed.createComponent(PtNotasApp);
  f.detectChanges();
  versionUpdates.next({ type: 'VERSION_DETECTED' });
  f.detectChanges();
  expect(f.nativeElement.textContent).not.toContain('versión nueva');
  versionUpdates.next({ type: 'VERSION_READY' });
  f.detectChanges();
  expect(f.nativeElement.textContent).toContain('Hay una versión nueva');
  expect(recargar).not.toHaveBeenCalled();
  f.nativeElement.querySelector('button').click();
  expect(recargar).toHaveBeenCalledOnce();
  vi.unstubAllGlobals();
});
