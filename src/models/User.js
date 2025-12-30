/**
 * Kullanıcı Modeli (User)
 * Kullanıcı kimlik bilgileri ve profil verileri
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
    {
        username: {
            type: String,
            required: [true, 'Kullanıcı adı gerekli'],
            unique: true,
            trim: true,
            minlength: [3, 'Kullanıcı adı en az 3 karakter olmalı'],
            maxlength: [30, 'Kullanıcı adı 30 karakteri geçemez'],
        },
        email: {
            type: String,
            required: [true, 'Email adresi gerekli'],
            unique: true,
            trim: true,
            lowercase: true,
            match: [/^\S+@\S+\.\S+$/, 'Lütfen geçerli bir email adresi girin'],
        },
        password: {
            type: String,
            required: [true, 'Şifre gerekli'],
            minlength: [6, 'Şifre en az 6 karakter olmalı'],
            select: false, // Varsayılan sorgularda şifreyi getirme
        },
        isActive: {
            type: Boolean,
            default: true,
        },
        lastSeen: {
            type: Date,
            default: Date.now,
        },
    },
    {
        timestamps: true,
    }
);

// Hızlı sorgular için indeksler
userSchema.index({ isActive: 1 });

// Kaydetmeden önce şifreyi hash'le
userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) {
        return next();
    }
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

// Şifre karşılaştırma metodu
userSchema.methods.comparePassword = async function (candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
};

// JSON çıktısını düzenle (hassas verileri gizle)
userSchema.methods.toJSON = function () {
    const user = this.toObject();
    delete user.password;
    delete user.__v;
    return user;
};

const User = mongoose.model('User', userSchema);

module.exports = User;
