import assert from 'node:assert/strict';
import test from 'node:test';
import { getPasswordRequirementsMessage } from '../../modules/auth/passwordValidation.js';
import { UsersService } from '../../modules/users/users.service.js';
import { readProjectSource } from '../sourceTestUtils.js';

const validAdminInput = {
  nombre: 'Ana',
  apellido: 'Pérez',
  correo: 'ana@example.com',
};

test('valida campos requeridos al crear una cuenta administrativa', () => {
  assert.equal(UsersService.validateAdminUserInput({
    ...validAdminInput,
    nombre: ' ',
  }).valid, false);
});

test('rechaza correo inválido al crear cuenta administrativa', () => {
  assert.equal(UsersService.validateAdminUserInput({
    ...validAdminInput,
    correo: 'correo-invalido',
  }).error, 'El correo electrónico no es válido');
});

test('genera contraseñas temporales seguras y aleatorias', () => {
  const first = UsersService.generateTemporaryPassword();
  const second = UsersService.generateTemporaryPassword();

  assert.notEqual(first, second);
  assert.equal(getPasswordRequirementsMessage(first), null);
});

test('indica exactamente cada requisito de contraseña que falta', () => {
  assert.equal(
    getPasswordRequirementsMessage('abc'),
    'La contraseña no cumple los requisitos. Requisitos faltantes: tener al menos 8 caracteres, incluir una letra mayúscula, incluir un número, incluir un carácter especial (!@#$%^&*.,).'
  );
  assert.equal(
    getPasswordRequirementsMessage('Correcta123!'),
    null
  );
  assert.equal(getPasswordRequirementsMessage('Correcta123.'), null);
  assert.equal(getPasswordRequirementsMessage('Correcta123,'), null);
});

test('acepta los datos correctos para el alta administrativa', () => {
  assert.deepEqual(UsersService.validateAdminUserInput(validAdminInput), { valid: true });
});

test('la respuesta administrativa ignora un rol almacenado obsoleto y prioriza el rol principal', () => {
  const response = UsersService.toUserResponse({
    id_usuario: 1,
    nombre: 'Ana',
    apellido: 'Pérez',
    departamento: null,
    correo: 'ana@example.com',
    password_hash: 'unused',
    rol: 'ADMINISTRADOR',
    roles: ['USUARIO'],
    activo: true,
    fecha_registro: '2026-01-01T00:00:00.000Z',
    ultimo_acceso: null,
  });

  assert.equal(response.rol, 'ADMINISTRADOR');
  assert.deepEqual(response.roles, ['ADMINISTRADOR']);
});

test('valida los campos editables de un usuario', () => {
  assert.deepEqual(UsersService.validateAdminUpdateUserInput({
    nombre: ' Ana ',
    apellido: ' Pérez ',
    correo: 'ana@example.com',
    rol: 'ADMINISTRADOR',
    activo: true,
  }), { valid: true });

  assert.match(
    UsersService.validateAdminUpdateUserInput({ nombre: ' ' }).error || '',
    /nombre debe tener entre 1 y 100 caracteres/
  );
  assert.equal(
    UsersService.validateAdminUpdateUserInput({ correo: 'correo-invalido' }).error,
    'El correo electrónico no es válido.'
  );
  assert.equal(
    UsersService.validateAdminUpdateUserInput({ roles: [] }).error,
    'Debes asignar al menos un rol válido.'
  );
});

test('protege el alta admin y fija ambos roles exclusivamente en el backend', () => {
  const serverSource = readProjectSource('server/index.ts');
  const usersSource = readProjectSource('server/modules/users/users.service.ts');
  const authSource = readProjectSource('server/modules/auth/auth.service.ts');

  assert.match(
    serverSource,
    /app\.post\('\/api\/admin\/users', authGuard, adminGuard, createAdminUserController\)/
  );
  assert.match(usersSource, /roles, activo, fecha_registro, debe_cambiar_password\)/);
  assert.match(usersSource, /ARRAY\['ADMINISTRADOR'\]::TEXT\[\]/);
  assert.match(usersSource, /sendTemporaryPasswordEmail\(correo, nombre, temporaryPassword\)/);
  assert.match(
    authSource,
    /VALUES \(\$1, \$2, \$3, \$4, \$5, 'USUARIO', TRUE, CURRENT_TIMESTAMP\)/
  );
  assert.match(usersSource, /debe_cambiar_password = FALSE/);
  assert.match(readProjectSource('server/common/guards.ts'), /PASSWORD_CHANGE_REQUIRED/);
});
