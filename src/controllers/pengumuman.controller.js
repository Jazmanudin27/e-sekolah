const PengumumanModel = require('../models/pengumuman.model');
const UserModel = require('../models/user.model');
const SekolahModel = require('../models/sekolah.model');
const { query } = require('../config/database');

function cleanKodeMember(val) {
  if (val === undefined || val === null) return null;
  const trimmed = String(val).trim();
  if (!trimmed || ['null', 'undefined'].includes(trimmed.toLowerCase())) return null;
  return trimmed;
}

async function resolveTenant(req) {
  let km = cleanKodeMember(req.user?.kode_member);

  if (!km && req.user) {
    if (
      req.user.type === 'Admin' ||
      ((req.user.id || req.user.username) && !req.user.kode_guru && !req.user.kode_kelas && !req.user.kode_siswa)
    ) {
      try {
        let adminRow = req.user.id ? await UserModel.findById(req.user.id) : null;
        if (!adminRow && req.user.username) {
          adminRow = await UserModel.findByUsernameOrEmail(req.user.username);
        }
        km = cleanKodeMember(adminRow?.kode_member);
      } catch (e) {}
    } else if (req.user.type === 'Guru' || req.user.kode_guru) {
      try {
        const rows = await query(
          'SELECT kode_member FROM guru WHERE kode_guru = ? OR username = ? LIMIT 1',
          [req.user.kode_guru || '', req.user.username || '']
        );
        km = cleanKodeMember(rows?.[0]?.kode_member);
      } catch (e) {}
    } else if (req.user.type === 'Kelas' || req.user.kode_kelas) {
      try {
        const rows = await query(
          'SELECT kode_member FROM kelas WHERE kode_kelas = ? OR username = ? LIMIT 1',
          [req.user.kode_kelas || '', req.user.username || '']
        );
        km = cleanKodeMember(rows?.[0]?.kode_member);
      } catch (e) {}
    } else if (req.user.type === 'Siswa' || req.user.kode_siswa) {
      try {
        const rows = await query(
          'SELECT kode_member FROM siswa WHERE kode_siswa = ? OR username = ? LIMIT 1',
          [req.user.kode_siswa || '', req.user.username || '']
        );
        km = cleanKodeMember(rows?.[0]?.kode_member);
      } catch (e) {}
    }
  }

  if (!km) {
    km = cleanKodeMember(req.query?.kode_member) || cleanKodeMember(req.body?.kode_member);
  }

  let primaryKm = null;
  try {
    const primary = await SekolahModel.get(null);
    primaryKm = cleanKodeMember(primary?.kode_member);
  } catch (e) {}

  if (!km) {
    return { kode_member: primaryKm, isPrimary: true };
  }

  const isPrimary = Boolean(primaryKm && km.toLowerCase() === primaryKm.toLowerCase());
  return { kode_member: km, isPrimary };
}

exports.getActiveAnnouncements = async (req, res, next) => {
  try {
    const { kode_member, isPrimary } = await resolveTenant(req);
    const list = await PengumumanModel.getAllActive(kode_member, isPrimary);
    res.json({
      success: true,
      data: list
    });
  } catch (err) {
    next(err);
  }
};

exports.getAdminAnnouncements = async (req, res, next) => {
  try {
    const { kode_member, isPrimary } = await resolveTenant(req);
    const list = await PengumumanModel.getAllAdmin(kode_member, isPrimary);
    res.json({
      success: true,
      data: list
    });
  } catch (err) {
    next(err);
  }
};

exports.createAnnouncement = async (req, res, next) => {
  try {
    const { judul, isi } = req.body;
    if (!judul || !isi) {
      return res.status(400).json({
        success: false,
        message: 'Judul dan isi pengumuman wajib diisi.'
      });
    }
    const { kode_member } = await resolveTenant(req);
    const id = await PengumumanModel.create({ ...req.body, kode_member });
    res.json({
      success: true,
      message: 'Pengumuman berhasil diterbitkan!',
      data: { id, ...req.body, kode_member }
    });
  } catch (err) {
    next(err);
  }
};

exports.updateAnnouncement = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { kode_member } = await resolveTenant(req);
    const updateData = { ...req.body };
    if (kode_member && updateData.kode_member === undefined) {
      updateData.kode_member = kode_member;
    }
    await PengumumanModel.update(id, updateData);
    res.json({
      success: true,
      message: 'Pengumuman berhasil diperbarui!'
    });
  } catch (err) {
    next(err);
  }
};

exports.deleteAnnouncement = async (req, res, next) => {
  try {
    const { id } = req.params;
    await PengumumanModel.delete(id);
    res.json({
      success: true,
      message: 'Pengumuman berhasil dihapus!'
    });
  } catch (err) {
    next(err);
  }
};

exports.uploadBanner = (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: 'Tidak ada file gambar yang diupload.'
    });
  }
  const fileUrl = `/uploads/pengumuman/${req.file.filename}`;
  res.json({
    success: true,
    message: 'Gambar banner berhasil diupload ke server!',
    url: fileUrl
  });
};
